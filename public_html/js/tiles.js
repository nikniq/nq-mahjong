/*
 * Shared mahjong tile artwork (solitaire and the 4-player game).
 * window.NQTiles.art({suit, n}) returns an inline SVG string.
 *   suit: dot|bam|chr (n 1-9), wind (n 0-3 E S W N), drag (n 0 red, 1 green, 2 white),
 *         flower|season (n 0-3)
 */
(function () {
    'use strict';
    /* ---------- tile artwork ---------- */

    const INK = { r: '#c0392b', g: '#1d7a46', b: '#1f4e9c', k: '#1b1b1b' };
    const PIPS = {
        1: [[30, 40]],
        2: [[30, 22], [30, 58]],
        3: [[15, 17], [30, 40], [45, 63]],
        4: [[18, 22], [42, 22], [18, 58], [42, 58]],
        5: [[17, 19], [43, 19], [30, 40], [17, 61], [43, 61]],
        6: [[18, 16], [42, 16], [18, 40], [42, 40], [18, 64], [42, 64]],
        7: [[14, 11], [30, 18], [46, 25], [18, 46], [42, 46], [18, 67], [42, 67]],
        8: [[18, 11], [42, 11], [18, 30], [42, 30], [18, 50], [42, 50], [18, 69], [42, 69]],
        9: [[14, 16], [30, 16], [46, 16], [14, 40], [30, 40], [46, 40], [14, 64], [30, 64], [46, 64]],
    };
    const CJK = 'font-family="\'Songti SC\',\'Noto Serif CJK TC\',\'Source Han Serif TC\',\'PingFang TC\',\'Microsoft JhengHei\',serif" font-weight="700" text-anchor="middle"';
    const text = (ch, y, size, fill) => `<text x="30" y="${y}" font-size="${size}" fill="${fill}" ${CJK}>${ch}</text>`;
    const corner = (ch, fill) => `<text x="5" y="14" font-size="12" fill="${fill}" font-family="system-ui,sans-serif" font-weight="700">${ch}</text>`;
    const artCache = {};

    /** SVG for a face {suit, n}: suit is dot|bam|chr|wind|drag|flower|season. */
    function art(f) {
        const faceId = f.suit + f.n;
        if (artCache[faceId]) return artCache[faceId];
        let g = '';
        if (f.suit === 'dot') {
            const r = f.n === 1 ? 17 : f.n <= 2 ? 12 : f.n <= 5 ? 9.5 : f.n === 6 ? 8.5 : 7;
            PIPS[f.n].forEach(([x, y], i) => {
                const c = f.n === 1 ? INK.r : [INK.b, INK.r, INK.g][i % 3];
                g += `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`
                   + `<circle cx="${x}" cy="${y}" r="${r * 0.55}" fill="none" stroke="#fff" stroke-width="${r * 0.18}"/>`
                   + `<circle cx="${x}" cy="${y}" r="${r * 0.2}" fill="#fff"/>`;
            });
        } else if (f.suit === 'bam') {
            const h = f.n === 1 ? 52 : f.n <= 5 ? 24 : f.n === 6 || f.n === 9 ? 19 : 15;
            const w = f.n === 1 ? 12 : 6.5;
            const mid = { 1: [0], 5: [2], 7: [0, 1, 2], 9: [1, 4, 7] }[f.n] || [];
            PIPS[f.n].forEach(([x, y], i) => {
                const c = mid.includes(i) ? INK.r : INK.g;
                g += `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${w / 2}" fill="${c}"/>`
                   + `<rect x="${x - w / 2 - 1}" y="${y - 1.2}" width="${w + 2}" height="2.4" rx="1.2" fill="${c}"/>`
                   + `<rect x="${x - 0.6}" y="${y - h / 2 + 2.5}" width="1.2" height="${h - 5}" fill="#fff" opacity=".55"/>`;
            });
        } else if (f.suit === 'chr') {
            g = corner(f.n, INK.k) + text('一二三四五六七八九'[f.n - 1], 36, 30, INK.k) + text('萬', 70, 31, INK.r);
        } else if (f.suit === 'wind') {
            g = corner('ESWN'[f.n], INK.k) + text('東南西北'[f.n], 58, 46, INK.k);
        } else if (f.suit === 'drag') {
            if (f.n === 0) g = text('中', 58, 48, INK.r);
            else if (f.n === 1) g = text('發', 58, 46, INK.g);
            else g = `<rect x="10" y="12" width="40" height="56" rx="5" fill="none" stroke="${INK.b}" stroke-width="4"/>`
                   + `<rect x="17" y="19" width="26" height="42" rx="2" fill="none" stroke="${INK.b}" stroke-width="1.5"/>`;
        } else if (f.suit === 'flower') {
            g = corner(f.n + 1, INK.r) + text('梅蘭菊竹'[f.n], 52, 38, INK.r)
              + `<text x="30" y="72" font-size="9" fill="${INK.r}" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="700">FLOWER</text>`;
        } else {
            g = corner(f.n + 1, INK.b) + text('春夏秋冬'[f.n], 52, 38, INK.b)
              + `<text x="30" y="72" font-size="9" fill="${INK.b}" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="700">SEASON</text>`;
        }
        return (artCache[faceId] = `<svg viewBox="0 0 60 80" aria-hidden="true" focusable="false">${g}</svg>`);
    }


    window.NQTiles = { art };
})();
