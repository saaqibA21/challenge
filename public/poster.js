// Draws a 1080x1920 story poster. winner: 'them', 'me', 'draw', or nothing for an upcoming match.
window.makePoster = async function ({ them, me, title, stake, winner }) {
  await Promise.all([document.fonts.load('80px "Dela Gothic One"'), document.fonts.load('700 40px "Familjen Grotesk"')]).catch(() => {});
  const W = 1080, H = 1920, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d');
  const display = '"Dela Gothic One", Impact, sans-serif', body = '"Familjen Grotesk", sans-serif';
  // Wraps to at most `lines` lines, shrinking the text until it fits. Returns the height used.
  function write(text, cx, top, width, size, lines, font, colour) {
    let rows;
    for (; ; size -= 4) {
      x.font = `${size}px ${font}`; rows = [];
      let row = '';
      for (const word of text.split(/\s+/)) {
        if (row && x.measureText(row + ' ' + word).width > width) { rows.push(row); row = word; } else row = row ? row + ' ' + word : word;
      }
      rows.push(row);
      if (size <= 24 || (rows.length <= lines && rows.every((r) => x.measureText(r).width <= width))) break;
    }
    x.fillStyle = colour; x.textAlign = 'center'; x.textBaseline = 'top';
    rows.forEach((r, i) => x.fillText(r, cx, top + i * size * 1.15, width));
    return rows.length * size * 1.15;
  }
  const shape = (colour, pts) => { x.fillStyle = colour; x.beginPath(); pts.forEach((p) => x.lineTo(...p)); x.fill(); };
  shape('#1746c9', [[0, 0], [W, 0], [W, 560], [0, 800]]);
  shape('#e23a22', [[W, 560], [W, H], [0, H], [0, 800]]);
  write('Challenge Engineer', W / 2, 110, 900, 46, 1, display, '#fff');
  write(them, W / 2, 270, 940, 150, 2, display, '#fff');
  write(me, W / 2, 850, 940, 150, 2, display, '#fff');
  x.fillStyle = '#ffd02e'; x.beginPath(); x.arc(W / 2, 680, 105, 0, 7); x.fill();
  write('VS', W / 2, 632, 180, 84, 1, display, '#14162b');
  x.fillStyle = '#fff'; x.fillRect(70, 1210, W - 140, 530);
  const head = !winner ? 'Who wins?' : winner === 'draw' ? 'It’s a draw' : `${winner === 'me' ? me : them} wins`;
  let y = 1240;
  y += write(head, W / 2, y, 840, 92, 2, display, '#14162b') + 24;
  y += write(title, W / 2, y, 840, 56, 2, body, '#14162b') + 14;
  write(stake, W / 2, y, 840, 44, 2, body, '#14162b');
  if (!/^(localhost|127\.)/.test(location.hostname)) write(location.host, W / 2, 1775, 900, 42, 1, display, '#fff');
  return c;
};
// Opens the phone's share sheet when there is one, otherwise downloads the picture.
window.sharePoster = async function (canvas) {
  const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
  const file = new File([blob], 'challenge-engineer.png', { type: 'image/png' });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { return await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: file.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
