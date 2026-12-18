'use strict';

/*
 * Known bugs that need a page, recorded as expected failures: each test fails because of its
 * bug, and Playwright reports an error if one starts to pass. Once a bug is fixed, remove
 * its knownBug() line and move the test next to the page's other tests.
 * Run with KNOWN_BUGS=show to see the failures themselves.
 *
 * None at the moment: every bug recorded here in step 1 was fixed in step 2.
 */
const { test } = require('@playwright/test');

// eslint-disable-next-line no-unused-vars
const knownBug = () => test.fail(!process.env.KNOWN_BUGS, 'known bug');
