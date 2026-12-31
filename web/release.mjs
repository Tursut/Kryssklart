const target = 'https://github.com/Tursut/Kryssklart.git';

export function publish(git, test, upload) {
  function verifyCheckout() {
    if (git('remote', 'get-url', '--all', 'origin') !== target ||
        git('remote', 'get-url', '--push', '--all', 'origin') !== target) {
      throw new Error('Release requires a single origin at ' + target);
    }
    if (git('status', '--porcelain')) throw new Error('Release requires a clean checkout');
    return git('rev-parse', 'HEAD');
  }

  const tested = verifyCheckout();
  test();
  if (verifyCheckout() !== tested) throw new Error('HEAD changed during tests');

  git('fetch', 'origin', 'main');
  if (git('rev-parse', 'origin/main') !== tested) {
    throw new Error('The tested commit must match origin/main. Review and test the current revision.');
  }

  // Pin the source to the tested commit, even if a later fetch moves origin/main.
  const site = git('rev-parse', tested + ':web/public');
  git('cat-file', '-e', site + ':index.html');
  return upload(site, tested);
}
