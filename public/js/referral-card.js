// A referral card's page shows its sender as dots. Look the sender up by the card's code
// and show the real name and email. Same-length dots keep the heading from moving.
const code = document.getElementById('portfolio-application-card')?.dataset.code;
const heading = document.querySelector('.home-profile > .home-profile__subtitle');

if (code && heading) {
  fetch('/api/referrals/card/' + code)
    .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
    .then((card) => {
      heading.textContent = card.intro.subtitle;
    })
    // The rest of the card still reads correctly without the sender.
    .catch(() => undefined);
}
