const test = require('node:test');
const assert = require('node:assert/strict');
const { parseRepoFullName, filterIssues } = require('../lib/github');

test('parseRepoFullName prunes whitespace and returns owner and repo', () => {
    assert.deepEqual(parseRepoFullName('  owner/repository  '), { owner: 'owner', repo: 'repository' });
});

test('parseRepoFullName rejects invalid values', () => {
    assert.throws(() => parseRepoFullName('repository'), /owner\/repo/);
    assert.throws(() => parseRepoFullName('owner/repository/extra'), /owner\/repo/);
    assert.throws(() => parseRepoFullName(null), /owner\/repo/);
});

test('filterIssues excludes pull requests', () => {
    const issues = [{ number: 1 }, { number: 2, pull_request: {} }, { number: 3 }];
    assert.deepEqual(filterIssues(issues), [{ number: 1 }, { number: 3 }]);
});
