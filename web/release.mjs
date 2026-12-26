const target = 'https://github.com/Tursut/Kryssklart.git';

export function publish(git, test) {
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

  git('fetch', 'origin', 'main', 'gh-pages');
  if (git('rev-parse', 'origin/main') !== tested) {
    throw new Error('The tested commit must match origin/main. Review and test the current revision.');
  }

  // Pin the source to the tested commit, even if a later fetch moves origin/main.
  const site = git('rev-parse', tested + ':web/public');
  const previous = git('rev-parse', 'origin/gh-pages');
  if (git('rev-parse', previous + '^{tree}') === site) {
    return { published: false, tested, site, pages: previous };
  }
  git('cat-file', '-e', site + ':index.html');
  const pages = git('commit-tree', site, '-p', previous, '-m', 'Publish Kryssklart from ' + tested);
  git('push', 'origin', pages + ':refs/heads/gh-pages');
  return { published: true, tested, site, pages };
}
