'use strict';

/* Checker's check function in Node, with the bundled zxcvbn-ts files. */
const files = ['core', 'language-common', 'language-en'].map((name) => require(`../../assets/js/vendor/zxcvbn-ts/${name}.js`).zxcvbnts);
module.exports = require('../../assets/js/check.js').create(Object.assign({}, ...files));
