
fetch('http://localhost:5000/api/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ identifier: 'testuser', password: 'password123' })
})
.then(res => res.json().then(data => ({status: res.status, data})))
.then(({status, data}) => {
  console.log('--- TEST RESULTS ---');
  console.log('HTTP STATUS:', status);
  console.log('RESPONSE:', JSON.stringify(data, null, 2));
  console.log('--------------------');
})
.catch(err => console.error(err));
