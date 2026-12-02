/* The public board and encrypted details belong to the same published snapshot. */
(() => {
  let board, details;
  function load() {
    if (!board) board = fetch('./data/take-profit.json', {cache:'no-store'})
      .then(response => { if (!response.ok) throw Error(); return response.json(); })
      .catch(error => { board = null; throw error; });
    return board;
  }
  const decode = text => Uint8Array.from(atob(text), char => char.charCodeAt(0));
  window.NeophyteTakeProfitPrivacy = {
    load,
    detail: (code, number) => details?.[code]?.[number],
    async unlock(password) {
      const {sealed} = await load();
      const encoder = new TextEncoder();
      const base = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
      const key = await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,
        salt:encoder.encode('Neophyte/public-take-profit/v1')}, base, {name:'AES-GCM',length:256}, false, ['decrypt']);
      const bytes = await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(sealed.iv)},key,decode(sealed.ciphertext));
      details = JSON.parse(new TextDecoder().decode(bytes));
      window.NeophyteTakeProfit?.refresh();
    },
    lock() {
      details = undefined;
      window.NeophyteTakeProfit?.refresh();
    }
  };
})();
