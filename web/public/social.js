// Set the public Page once. Update date and post together after publication.
const facebook = {
  page: 'https://www.facebook.com/people/Kryssklartse/61598282734329/',
  date: '',
  post: ''
};

export function showSocial({ page, date, post } = facebook) {
  const follow = document.querySelector('#facebookFollow');
  const daily = document.querySelector('#facebookDaily');
  if (!/^https:\/\/(www\.)?facebook\.com\/[^/?#]+/i.test(page)) return;
  follow.querySelector('a').href = page;
  follow.hidden = false;

  if (!/^https:\/\/(www\.|m\.)?facebook\.com\/(?:[^/?#]+\/posts\/[^/?#]+|share\/[^?#]+|permalink\.php\?.*story_fbid=|photo(?:\.php)?\/?\?.*fbid=)/i.test(post)) return;
  const stockholm = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Stockholm', dateStyle: 'short'
  });
  let timer;
  function refresh() {
    clearTimeout(timer);
    const now = new Date();
    daily.hidden = stockholm.format(now) !== date;
    if (daily.hidden) {
      daily.removeAttribute('href');
      return;
    }
    daily.href = post;
    // Swedish midnight always falls on a whole UTC hour, even on DST days.
    const hour = 3600000;
    timer = setTimeout(refresh, hour - now.getTime() % hour);
  }
  refresh();
  window.addEventListener('pageshow', refresh);
  document.addEventListener('visibilitychange', refresh);
}
