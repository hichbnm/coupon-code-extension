const fetch = require('node-fetch');

async function testAPI() {
  try {
    console.log('Testing coupon API...');
    const response = await fetch('http://localhost:5000/api/v1/couponextension/get-coupon', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ url: 'ebay.com' })
    });

    console.log('Response status:', response.status);
    const data = await response.json();
    console.log('Response data:', JSON.stringify(data, null, 2));

  } catch (error) {
    console.error('Error:', error.message);
  }
}

testAPI();
