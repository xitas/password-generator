'use strict';

/* Bundled third-party files are the published ones, unchanged, with their licenses. */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const folder = path.join(__dirname, '..', '..', 'assets', 'js', 'vendor');
const FILES = {
  'qrcode-generator/qrcode.js': '79ec86f82856005b1c887905cfccfcfbec3821ca61c7fd5a952faa5f778f791c',
  'zxcvbn-ts/core.js': 'd6f1d29f7e9b89d5b8aa0195d01a5ddecc9eb56180a8748efd904265148e19aa',
  'zxcvbn-ts/language-common.js': '4541249ca2e666230b9a5ca729162ce7feb0891255ec92914a7f173dc507843a',
  'zxcvbn-ts/language-en.js': '8097ebef4edc2ecd3a501658b96ad3f52b92483dd733fceeb8c9af1c7ff27068',
};

for (const [file, sha256] of Object.entries(FILES)) {
  test(`vendor/${file} is unchanged`, () => {
    // Git may check files out with Windows line ends.
    const text = fs.readFileSync(path.join(folder, file), 'utf8').replace(/\r\n/g, '\n');
    assert.equal(crypto.createHash('sha256').update(text).digest('hex'), sha256);
  });
}

test('every vendor folder has its license, and no file is missing from this test', () => {
  for (const name of fs.readdirSync(folder)) {
    assert.match(fs.readFileSync(path.join(folder, name, 'LICENSE.txt'), 'utf8'), /MIT License[\s\S]*Permission is hereby granted, free of charge/);
    const scripts = fs.readdirSync(path.join(folder, name)).filter((f) => f.endsWith('.js')).map((f) => `${name}/${f}`);
    for (const script of scripts) assert.ok(script in FILES, script);
  }
});
