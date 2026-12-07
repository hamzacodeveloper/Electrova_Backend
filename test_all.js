const controllers = [
  './src/controllers/productController',
  './src/controllers/authController',
  './src/controllers/categoryController',
  './src/controllers/cartController',
  './src/controllers/bannerController',
  './src/controllers/orderController',
  './src/controllers/reviewController',
  './src/controllers/contactController'
];

let allOk = true;
for (const c of controllers) {
  try {
    require(c);
    console.log('OK:', c.split('/').pop());
  } catch (e) {
    console.log('ERROR:', c.split('/').pop(), '-', e.message);
    allOk = false;
  }
}
console.log(allOk ? 'All controllers loaded successfully!' : 'Some controllers failed');