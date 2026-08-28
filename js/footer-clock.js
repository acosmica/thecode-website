(function () {
  var clocks = [
    { el: document.getElementById('clockSSA'), tz: 'America/Bahia' },
    { el: document.getElementById('clockNYC'), tz: 'America/New_York' }
  ].filter(function (c) { return c.el; });

  if (!clocks.length) return;

  function format(tz) {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    }).format(new Date());
  }

  function tick() {
    clocks.forEach(function (c) {
      c.el.textContent = format(c.tz);
    });
  }

  tick();
  setInterval(tick, 1000);
})();
