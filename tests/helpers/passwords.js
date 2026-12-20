'use strict';

/* Passwords for the quality check of Check mode. */

/* All must be rated weak: the kinds of passwords that attackers try first. */
const WEAK = `
password P@ssw0rd p@ssw0rd123! Pa$$w0rd passw0rd! Password1! MyPassword2023 drowssap L3tm31n letmein trustno1
123456 0123456789 987654321 789456123 111111 123123 1234qwer q1w2e3r4 1qaz2wsx !QAZ2wsx
qwerty qwertyuiop asdfghjkl zxcvbnm qazwsxedc azerty azertyuiop qsdfghjklm
abc123 abcdefgh abcabcabc aaaaaaaa 789789 xyzxyz
iloveyou monkey dragon sunshine football master shadow superman starwars welcome1 Welcome2024! hello123 princess1 admin root nimda321
michael jennifer Jessica1990 john1985 Charlie123 jordan23 Samantha! Smith1975
12071987 1987-07-12 19870712 07/12/1987 Summer2025 november2024 Chelsea2012 liverpool Mustang69 blink182 S3cur1ty1
`.trim().split(/\s+/);

/* Long, but made of predictable pieces: never strong. */
const LONG_BUT_PREDICTABLE = [
  'passwordpasswordpassword', 'qwertyuiopasdfghjklzxcvbnm', 'abcdefghijklmnopqrstuvwxyz1234567890', 'a'.repeat(60),
  '1234567890qwertyuiop', 'iloveyouiloveyouiloveyou', 'abcabcabcabcabcabcabcabc', '19871987198719871987', 'Jennifer12071987Michael',
  'qwerty123456qwerty123456', 'P@ssw0rdP@ssw0rd2024', 'monkeydragonfootball', 'januaryfebruarymarchapril', 'azertyuiopqsdfghjklm',
  'thequickbrownfoxjumpsoverthelazydog', 'Correct Horse Battery Staple!', 'To be or not to be, that is the question', 'may-the-force-be-with-you'
];

/* Words the dictionaries mostly don't have: must not be taken for random characters. */
const OTHER_LANGUAGES = [
  'motdepasse2024', 'wachtwoord1!', 'minhasenhasecreta', 'C0ntr4s3ñ4!2024', 'JeTaimeMonAmour123', 'Donaudampfschiff7', 'ForzaJuventus1897!',
  'Barcelona_Campeon_2015', 'ParolaMeaSecreta99', 'Schatz!Liebe!2011', 'Kucing_Lucu_123', 'Krankenschwester', 'konnichiwasekai', 'merhabadunya',
  'hyvaapaivaakuka', 'MeinHundHeisstBello!', 'quetalmiamigo', 'Sch0k0lade!'
];

module.exports = { WEAK, LONG_BUT_PREDICTABLE, OTHER_LANGUAGES };
