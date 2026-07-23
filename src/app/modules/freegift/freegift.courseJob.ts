import { CourseGenJobModel, GiftItemModel } from './freegift.model';
import { CourseJobStatus } from './freegift.interface';

// Pluggable generator. Swap the stub for a real LLM/queue worker later without
// touching callers.
export interface ICourseGenerator {
  generate(input: { category: string; keywords: string[] }):
    Promise<{ title: string; syllabus: string; lessons: { title: string; body: string }[] }>;
}

// Stub: deterministic placeholder, returned immediately. Real AI generation is a
// drop-in replacement behind this interface.
export const stubCourseGenerator: ICourseGenerator = {
  async generate({ category, keywords }) {
    return {
      title: `Mastering ${category}`,
      syllabus: `Auto-generated course for ${category} based on: ${keywords.join(', ')}`,
      lessons: [{ title: 'Introduction', body: 'Coming soon (AI generation pending).' }],
    };
  },
};

export const enqueueCourseJob = (category: string, keywords: string[], userId?: string) =>
  CourseGenJobModel.create({ category, keywords, requestedByUserId: userId, status: CourseJobStatus.QUEUED });

// Worker step (called by a queue processor / cron / manual trigger). Idempotent per job.
export const runCourseJob = async (jobId: string, generator: ICourseGenerator = stubCourseGenerator) => {
  const job = await CourseGenJobModel.findById(jobId);
  if (!job || job.status === CourseJobStatus.DONE) return;
  job.status = CourseJobStatus.RUNNING;
  await job.save();
  try {
    const out = await generator.generate({ category: job.category, keywords: job.keywords });
    job.result = { syllabus: out.syllabus, lessons: out.lessons };
    if (job.giftItemId) {
      await GiftItemModel.findByIdAndUpdate(job.giftItemId, {
        $set: { 'payload.generated': true, 'payload.syllabusJobId': String(job._id), title: out.title },
      });
    }
    job.status = CourseJobStatus.DONE;
  } catch (e: any) {
    job.status = CourseJobStatus.ERROR;
    job.error = e?.message || 'gen failed';
  }
  await job.save();
};
