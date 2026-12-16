/* Torneio Impulse Padel BVB — sistema de sorteio e classificação
 * Torneio masculino, 20 jogadores iniciais (cadastro expansível), 5 rodadas, 4 jogos por rodada,
 * quadras Stone (verde) e Cresol (laranja). Dados salvos no navegador. */
(() => {
  'use strict';

  const KEY = 'impulse-padel-bvb-v2';
  const ROUNDS = 5;
  const INITIAL_PLAYERS = 20;
  const PLAYERS_PER_ROUND = 16;
  const COURTS = {
    stone: { name: 'Stone', tag: 'Quadra verde' },
    cresol: { name: 'Cresol', tag: 'Quadra laranja' },
  };
  const SLOTS = [
    { court: 'stone', slot: 1 }, { court: 'cresol', slot: 1 },
    { court: 'stone', slot: 2 }, { court: 'cresol', slot: 2 },
  ];

  const blank = () => ({
    version: 1,
    started: false,
    players: [],
    setup: { players: Array(INITIAL_PLAYERS).fill('') },
    rounds: [],
    settings: {},
    tab: 'jogadores',
  });

  let S = load();

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const s = JSON.parse(raw);
        const state = Object.assign(blank(), s);
        state.setup = { players: Array.isArray(s.setup?.players) ? s.setup.players : [...(s.setup?.D || []), ...(s.setup?.E || [])] };
        while (!state.started && state.setup.players.length < INITIAL_PLAYERS) state.setup.players.push('');
        state.settings = {};
        if (Array.isArray(state.players)) state.players.forEach(p => { p.side = 'M'; });
        return state;
      }
    } catch (e) { /* armazenamento indisponível */ }
    return blank();
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } }

  // ---------- utilitários ----------
  function rnd() {
    if (window.crypto && crypto.getRandomValues) {
      const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296;
    }
    return Math.random();
  }
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const player = (id) => S.players.find((p) => p.id === id);
  const pname = (id) => (player(id) ? player(id).name : '?');
  const done = (g) => Number.isInteger(g.sa) && Number.isInteger(g.sb);
  const roundDone = (r) => r.games.every(done);
  const lastRound = () => S.rounds[S.rounds.length - 1];
  const tkey = (team) => team.slice().sort().join('+');
  const courtSort = (a, b) => (a.court === 'stone' ? 0 : 1) - (b.court === 'stone' ? 0 : 1);
  const finished = () => S.rounds.length === ROUNDS && roundDone(lastRound());

  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2600);
  }


  // ---------- classificação ----------
  function standings() {
    const rows = {};
    S.players.forEach((p) => { rows[p.id] = { id: p.id, name: p.name, pts: 0, j: 0, v: 0, e: 0, d: 0, pf: 0, ps: 0, form: [], rests: 0 }; });
    S.rounds.forEach((r) => {
      const active = new Set(r.games.flatMap(g => [...g.a, ...g.b]));
      S.players.forEach(p => { if (!active.has(p.id)) rows[p.id].rests++; });
      r.games.forEach((g) => {
        if (!done(g)) return;
        [[g.a, g.sa, g.sb], [g.b, g.sb, g.sa]].forEach(([team, f, opp]) => team.forEach((id) => {
          const x = rows[id]; if (!x) return;
          x.j++; x.pf += f; x.ps += opp;
          if (f > opp) { x.v++; x.pts += 3; x.form.push('V'); }
          else if (f === opp) { x.e++; x.pts += 1; x.form.push('E'); }
          else { x.d++; x.form.push('D'); }
        }));
      });
    });
    return Object.values(rows).sort((a, b) => b.pts - a.pts || (b.pf - b.ps) - (a.pf - a.ps) || b.pf - a.pf || a.id.localeCompare(b.id));
  }

  // ---------- sorteio totalmente aleatório, priorizando combinações inéditas ----------
  function allMatchings(items) {
    if (!items.length) return [[]];
    const [a, ...rest] = items; const out = [];
    rest.forEach((b, i) => allMatchings(rest.filter((_, j) => j !== i)).forEach(m => out.push([[a, b], ...m])));
    return out;
  }
  function historyPairs() {
    const partners = new Set(), opponents = new Set(), matchups = new Set();
    S.rounds.forEach(r => r.games.forEach(g => {
      partners.add([ ...g.a ].sort().join('+')); partners.add([ ...g.b ].sort().join('+'));
      g.a.forEach(x => g.b.forEach(y => opponents.add([x,y].sort().join('-'))));
      matchups.add([tkey(g.a), tkey(g.b)].sort().join(' x '));
    }));
    return { partners, opponents, matchups };
  }
  function drawRound() {
    const n = S.rounds.length + 1;
    const history = historyPairs();
    const appearances = Object.fromEntries(S.players.map(p => [p.id, S.rounds.reduce((sum,r) => sum + (r.games.some(g => [...g.a,...g.b].includes(p.id)) ? 1 : 0), 0)]));
    const levels = [...new Set(Object.values(appearances))].sort((a,b)=>a-b);
    const ordered = levels.flatMap(level => shuffle(S.players.filter(p=>appearances[p.id]===level).map(p=>p.id)));
    const active = ordered.slice(0, Math.min(PLAYERS_PER_ROUND, S.players.length));
    if (active.length < 4 || active.length % 4) throw new Error('A quantidade de jogadores deve permitir formar jogos completos.');
    let bestTeams = null, bestCost = Infinity;
    for (let k=0;k<5000;k++) {
      const ids = shuffle(active); const teams = [];
      for (let i=0;i<ids.length;i+=2) teams.push([ids[i],ids[i+1]]);
      const cost = teams.reduce((c,t) => c + (history.partners.has(tkey(t)) ? 100 : 0), 0);
      if (cost < bestCost) { bestCost=cost; bestTeams=teams; }
      if (!cost) break;
    }
    const teams = bestTeams.map(p => ({p,label:''}));
    const matchings = allMatchings([...teams.keys()]);
    let best = Infinity, candidates=[];
    matchings.forEach(m => {
      let cost=0;
      m.forEach(([i,j]) => {
        const A=teams[i].p, B=teams[j].p;
        if (history.matchups.has([tkey(A),tkey(B)].sort().join(' x '))) cost+=10000;
        A.forEach(x=>B.forEach(y=>{if(history.opponents.has([x,y].sort().join('-')))cost+=1;}));
      });
      if(cost<best){best=cost;candidates=[m];} else if(cost===best)candidates.push(m);
    });
    const chosen=shuffle(candidates[Math.floor(rnd()*candidates.length)]);
    const games=chosen.map(([i,j],idx)=>{
      const A=teams[i],B=teams[j]; const swap=rnd()<0.5;
      return {id:`r${n}g${idx+1}`,court:SLOTS[idx].court,slot:SLOTS[idx].slot,a:(swap?B:A).p,b:(swap?A:B).p,la:'',lb:'',sa:null,sb:null};
    });
    S.rounds.push({n,mode:'random',games,at:Date.now(),resting:S.players.map(p=>p.id).filter(id=>!active.includes(id))});
  }

  function canDraw() {
    if (!S.started || S.rounds.length >= ROUNDS) return false;
    return !S.rounds.length || roundDone(lastRound());
  }
  const roundHasScores = (r) => r.games.some((g) => g.sa !== null || g.sb !== null);

  // ---------- ações ----------
  const actions = {
    tab(el) { S.tab = el.dataset.tab; save(); render(); window.scrollTo({ top: 0, behavior: 'smooth' }); },
    example() {
      S.setup.players = ['Lucas','Rafael','Bruno','Thiago','Diego','Marcelo','Felipe','André','Gustavo','Rodrigo','Pedro','Mateus','Daniel','Vinícius','Leandro','Caio','Eduardo','Henrique','João','Vitor']; save(); render();
    },
    addPlayer() { S.setup.players.push(''); save(); render(); const el=document.querySelector(`[data-setup-idx="${S.setup.players.length-1}"]`); if(el) el.focus(); },
    removePlayer(el) { const i=Number(el.dataset.idx); if(S.setup.players.length<=20) return toast('O cadastro inicial de 20 jogadores deve ser mantido.'); S.setup.players.splice(i,1); save(); render(); },
    start() {
      const names = S.setup.players.map(s => s.trim()).filter(Boolean);
      if (names.length < 16) return toast('Cadastre pelo menos 16 jogadores para iniciar.');
      if (names.length % 4) return toast('A quantidade de jogadores deve ser múltipla de 4 (16, 20, 24...).');
      const lower = names.map(s => s.toLowerCase());
      if (new Set(lower).size !== lower.length) return toast('Há nomes repetidos. Use nomes únicos.');
      S.players = names.map((name,i) => ({id:`M${i+1}`,name,side:'M',tb:rnd()}));
      S.started = true; S.tab = 'rodadas'; save(); render();
      toast('Torneio iniciado! Sorteie a 1ª rodada.');
    },
    draw() {
      if (!canDraw()) return toast('Finalize todos os placares da rodada atual antes de sortear.');
      drawRound(); S.tab = 'rodadas'; save(); render();
      toast(`Rodada ${S.rounds.length} sorteada!`);
    },
    redraw() {
      const r = lastRound();
      if (!r || roundHasScores(r)) return toast('Só é possível sortear de novo antes de lançar placares.');
      S.rounds.pop(); drawRound(); save(); render();
      toast(`Rodada ${r.n} sorteada novamente.`);
    },
    undo() {
      const r = lastRound();
      if (!r || roundHasScores(r)) return toast('Apague os placares desta rodada antes de desfazer.');
      if (!confirm(`Desfazer o sorteio da rodada ${r.n}?`)) return;
      S.rounds.pop(); save(); render();
    },
    fullscreen() {
      const el = document.documentElement;
      if (!document.fullscreenElement) (el.requestFullscreen ? el.requestFullscreen() : Promise.resolve()).catch(() => {});
      else document.exitFullscreen();
    },
    export() {
      const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `torneio-impulse-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`;
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
    import() { document.getElementById('importFile').click(); },
    reset() {
      if (!confirm('Apagar TODO o torneio (jogadores, rodadas e placares)? Faça um backup antes.')) return;
      S = blank(); save(); render(); toast('Torneio reiniciado.');
    },
  };

  // ---------- render ----------
  const sideTag = () => '<span class="side side-M">M</span>'; 

  function header() {
    const n = S.rounds.length;
    const status = !S.started ? 'Inscrições' : finished() ? 'Torneio encerrado' : n ? `Rodada ${n} de ${ROUNDS}` : 'Aguardando sorteio';
    const dots = Array.from({ length: ROUNDS }, (_, i) => {
      const r = S.rounds[i];
      const cls = !r ? '' : roundDone(r) ? 'done' : 'live';
      return `<span class="dot ${cls}" title="Rodada ${i + 1}">${i + 1}</span>`;
    }).join('');
    return `
    <header class="hero">
      <div class="hero-inner">
        <div class="brand">
          <div class="ball" aria-hidden="true"></div>
          <div>
            <p class="eyebrow">Padel Futebolizado</p>
            <h1>Torneio Impulse Padel BVB</h1>
          </div>
        </div>
        <div class="chips">
          <span class="chip">📍 Impulse Padel BVB</span>
          <span class="chip">👥 ${S.players.length || S.setup.players.filter(x => x.trim()).length || 20} jogadores</span>
          <span class="chip">🏆 Masculino · 5 rodadas</span>
        </div>
        <div class="progress">
          <span class="status">${status}</span>
          <div class="dots">${dots}</div>
        </div>
      </div>
      <nav class="tabs" role="tablist">
        ${[['jogadores', 'Jogadores'], ['rodadas', 'Rodadas'], ['classificacao', 'Classificação'], ['telao', 'Telão'], ['regras', 'Regras']]
          .map(([k, l]) => `<button role="tab" class="tab ${S.tab === k ? 'active' : ''}" data-action="tab" data-tab="${k}" ${!S.started && ['rodadas', 'classificacao', 'telao'].includes(k) ? 'disabled' : ''}>${l}</button>`).join('')}
      </nav>
    </header>`;
  }

  function viewPlayers() {
    const names = S.started ? S.players.map(p=>p.name) : S.setup.players;
    return `
      <section class="card">
        <div class="card-head"><h2>Jogadores masculinos</h2><span class="muted">${names.length} cadastrados</span></div>
        <ol class="name-list player-list">
          ${names.map((name,i)=>`<li><span class="num">${i+1}</span><input type="text" maxlength="28" placeholder="Nome do jogador ${i+1}" value="${esc(name)}" ${S.started?`data-pid="${S.players[i].id}"`:`data-setup-idx="${i}"`} autocomplete="off" />${!S.started&&i>=INITIAL_PLAYERS?`<button class="btn danger small-btn" data-action="removePlayer" data-idx="${i}" aria-label="Remover jogador">×</button>`:''}</li>`).join('')}
        </ol>
        ${!S.started?`<div class="actions left"><button class="btn ghost" data-action="addPlayer">＋ Adicionar jogador</button></div><p class="muted small">Cadastro inicial de 20 jogadores. É possível adicionar mais participantes; a quantidade total deve ser múltipla de 4. Em cada rodada, até 16 jogadores participam e os demais descansam, com rodízio equilibrado.</p>`:`<p class="muted small">Torneio em andamento — você pode corrigir a grafia dos nomes.</p>`}
      </section>
      <div class="actions">${S.started?'<span class="muted">Torneio em andamento.</span>':`<button class="btn ghost" data-action="example">Preencher exemplo</button><button class="btn primary" data-action="start">Iniciar torneio →</button>`}</div>
      <section class="card subtle"><div class="card-head"><h2>Backup</h2></div><p class="muted small">Os dados ficam salvos neste navegador. Exporte um backup ao fim de cada rodada.</p><div class="actions left"><button class="btn ghost" data-action="export">Exportar backup</button><button class="btn ghost" data-action="import">Importar backup</button><button class="btn danger" data-action="reset">Reiniciar torneio</button><input type="file" id="importFile" accept="application/json" hidden /></div></section>`;
  }

  function teamBlock(team, label, score, side, g, editable, r) {
    const win = done(g) && (side === 'a' ? g.sa > g.sb : g.sb > g.sa);
    const draw = done(g) && g.sa === g.sb;
    return `
      <div class="team ${win ? 'win' : ''} ${draw ? 'draw' : ''}">
        <div class="team-names">
          ${label ? `<span class="seed">${esc(label)}</span>` : ''}
          ${team.map((id) => `<div class="pl">${sideTag(id)}<span>${esc(pname(id))}</span></div>`).join('')}
        </div>
        ${editable
          ? `<input class="score" type="number" inputmode="numeric" min="0" max="99" id="s-${g.id}-${side}" data-game="${g.id}" data-round="${r.n}" data-team="${side}" value="${score ?? ''}" placeholder="–" aria-label="Placar" />`
          : `<span class="score ro">${score ?? '–'}</span>`}
      </div>`;
  }

  function gameCard(g, r, editable) {
    const c = COURTS[g.court];
    const res = !done(g) ? '<span class="pill wait">Aguardando placar</span>'
      : g.sa === g.sb ? '<span class="pill draw">Empate · 1 pt cada</span>'
        : '<span class="pill win">Vitória · 3 pts</span>';
    return `
      <article class="game court-${g.court}">
        <div class="game-head"><span class="court-name">Quadra ${c.name}</span><span class="court-tag">${c.tag}</span></div>
        ${teamBlock(g.a, g.la, g.sa, 'a', g, editable, r)}
        <div class="vs">x</div>
        ${teamBlock(g.b, g.lb, g.sb, 'b', g, editable, r)}
        <div class="game-foot">${res}</div>
      </article>`;
  }

  function roundCard(r, editable) {
    const slots = [1,2].map(slot=>`<div class="slot"><div class="slot-head"><span>Jogos ${slot}</span></div><div class="games">${r.games.filter(g=>g.slot===slot).sort(courtSort).map(g=>gameCard(g,r,editable)).join('')}</div></div>`).join('');
    const ok=roundDone(r);
    const resting=(r.resting||[]).map(pname).join(', ');
    return `<section class="card round ${ok?'closed':'open'}"><div class="card-head"><h2>Rodada ${r.n}</h2><div class="badges"><span class="pill random">🎲 Sorteio aleatório</span><span class="pill ${ok?'win':'live'}">${ok?'Encerrada':'Em andamento'}</span></div></div>${slots}${resting?`<p class="muted small">Descansam nesta rodada: ${esc(resting)}</p>`:''}</section>`;
  }

  function viewRounds() {
    const r = lastRound();
    const next = S.rounds.length + 1;
    let bar = '';
    if (finished()) {
      bar = `<div class="banner win">🏆 Torneio encerrado! Veja o resultado final na aba Classificação.</div>`;
    } else if (canDraw()) {
      const mode = 'duplas e confrontos totalmente aleatórios';
      bar = `<div class="banner"><div><b>Pronto para a Rodada ${next}</b><span class="muted"> · ${mode}</span></div>
             <button class="btn primary" data-action="draw">🎲 Sortear rodada ${next}</button></div>`;
    } else if (r) {
      const left = r.games.filter((g) => !done(g)).length;
      bar = `<div class="banner live"><div><b>Rodada ${r.n} em andamento</b><span class="muted"> · falta${left > 1 ? 'm' : ''} ${left} placar${left > 1 ? 'es' : ''} para liberar o próximo sorteio</span></div>
        ${!roundHasScores(r) ? `<div class="row"><button class="btn ghost" data-action="redraw">Sortear de novo</button><button class="btn ghost" data-action="undo">Desfazer</button></div>` : ''}</div>`;
    }
    const cards = S.rounds.slice().reverse().map((x) => roundCard(x, x === r)).join('');
    const pending = Array.from({ length: ROUNDS - S.rounds.length }, (_, i) => {
      const n = S.rounds.length + i + 1;
      return `<div class="pending"><b>Rodada ${n}</b> · 🎲 duplas e confrontos aleatórios</div>`;
    }).join('');
    return `${bar}${S.rounds.length && !finished() ? '<p class="muted small hint">Placar no estilo tie-break (pontos corridos). Empate é permitido. Apenas a rodada atual pode ser editada.</p>' : ''}${cards}${pending ? `<section class="card subtle"><div class="card-head"><h2>Próximas rodadas</h2></div>${pending}</section>` : ''}`;
  }

  function table(rows, compact=false) {
    return `<section class="card"><div class="card-head"><h2>Classificação geral</h2></div><div class="table-wrap"><table class="standings ${compact?'compact':''}"><thead><tr><th>#</th><th class="l">Jogador</th><th>P</th><th>J</th>${compact?'':'<th>V</th><th>E</th><th>D</th><th>PF</th><th>PS</th>'}<th>SG</th>${compact?'':'<th>Desc.</th><th class="l">Últimos</th>'}</tr></thead><tbody>${rows.map((x,i)=>`<tr class="${i<3?`top top${i+1}`:''}"><td><span class="pos">${i+1}</span></td><td class="l name">${esc(x.name)}</td><td><b>${x.pts}</b></td><td>${x.j}</td>${compact?'':`<td>${x.v}</td><td>${x.e}</td><td>${x.d}</td><td>${x.pf}</td><td>${x.ps}</td>`}<td>${x.pf-x.ps>0?'+':''}${x.pf-x.ps}</td>${compact?'':`<td>${x.rests}</td><td class="l"><span class="form">${x.form.map(f=>`<i class="f-${f}">${f}</i>`).join('')}</span></td>`}</tr>`).join('')}</tbody></table></div></section>`;
  }
  function viewStandings() {
    const st=standings();
    return `${finished()?`<section class="card podium"><div class="card-head"><h2>🏆 Campeão</h2></div><p class="champ-name">${esc(st[0]?.name||'')}</p><p class="muted small">${st[0]?.pts||0} pontos · saldo ${(st[0]?.pf||0)-(st[0]?.ps||0)}</p></section>`:''}${table(st)}<p class="muted small center">Critérios: 1º pontos (V=3, E=1, D=0) · 2º saldo de pontos · 3º pontos feitos · 4º sorteio.</p>`;
  }

  function viewTV() {
    const r = lastRound(); const st = standings();
    const games = r ? [1, 2].map((s) => `
      <div class="slot"><div class="slot-head"><span>Jogos ${s}</span></div>
      <div class="games">${r.games.filter((g) => g.slot === s).sort(courtSort).map((g) => gameCard(g, r, false)).join('')}</div></div>`).join('')
      : '<p class="muted">Nenhuma rodada sorteada ainda.</p>';
    return `
      <div class="tv">
        <div class="tv-head"><h2>${r ? `Rodada ${r.n} · 🎲 aleatória` : 'Aguardando sorteio'}</h2>
          <button class="btn ghost" data-action="fullscreen">⛶ Tela cheia</button></div>
        <div class="tv-grid">
          <section class="card">${games}</section>
          <div>${table(st, true)}</div>
        </div>
      </div>`;
  }

  function viewRules() {
    return `<section class="card rules"><div class="card-head"><h2>Como funciona</h2></div><div class="rules-grid"><div><h3>📋 Formato</h3><ul><li>Torneio masculino, com 20 jogadores no cadastro inicial e opção de adicionar participantes.</li><li>5 rodadas, com 4 jogos por rodada.</li><li>Até 16 jogadores atuam em cada rodada; participantes excedentes descansam em rodízio equilibrado.</li><li>Quadras Stone (verde) e Cresol (laranja).</li></ul></div><div><h3>⚽ Pontuação</h3><ul><li>Vitória 3 · Empate 1 · Derrota 0.</li><li>Placar estilo tie-break, pontos corridos, sem vantagem.</li><li>Os pontos do jogo valem para os dois jogadores da dupla.</li></ul></div><div><h3>🥇 Desempate</h3><ul><li>1º Pontos conquistados</li><li>2º Saldo de pontos</li><li>3º Pontos feitos</li><li>4º Sorteio (definido automaticamente no início)</li></ul></div><div><h3>🎲 Sorteio</h3><ul><li>Todas as rodadas têm sorteio totalmente aleatório de duplas e confrontos.</li><li>O sistema prioriza duplas inéditas e evita repetir confrontos e adversários sempre que possível.</li><li>A participação e o descanso são equilibrados quando houver mais de 16 jogadores.</li><li>A rodada seguinte só pode ser sorteada após todos os placares da atual.</li></ul></div></div></section>`;
  }

  function render() {
    const views = { jogadores: viewPlayers, rodadas: viewRounds, classificacao: viewStandings, telao: viewTV, regras: viewRules };
    if (!S.started && ['rodadas', 'classificacao', 'telao'].includes(S.tab)) S.tab = 'jogadores';
    document.body.classList.toggle('is-tv', S.tab === 'telao');
    document.getElementById('app').innerHTML = `${header()}<main class="container">${(views[S.tab] || viewPlayers)()}</main>
      <footer class="foot">Impulse Padel BVB · sistema de sorteio futebolizado</footer>`;
  }

  // ---------- eventos ----------
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (el && !el.disabled && actions[el.dataset.action]) actions[el.dataset.action](el);
  });

  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.setupIdx !== undefined) { S.setup.players[Number(t.dataset.setupIdx)] = t.value; save(); }
    else if (t.dataset.pid) { const p = player(t.dataset.pid); if (p && t.value.trim()) { p.name = t.value.trim(); save(); } }
    else if (t.dataset.game) {
      const r = S.rounds.find((x) => x.n === Number(t.dataset.round));
      const g = r && r.games.find((x) => x.id === t.dataset.game);
      if (!g || r !== lastRound()) return;
      const v = t.value === '' ? null : Math.max(0, Math.min(99, parseInt(t.value, 10)));
      g[t.dataset.team === 'a' ? 'sa' : 'sb'] = Number.isInteger(v) ? v : null; save();
    }
  });

  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'importFile' && t.files[0]) {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(reader.result);
          if (!data || !Array.isArray(data.rounds) || !data.setup) throw new Error('inválido');
          S = Object.assign(blank(), data); save(); render(); toast('Backup importado.');
        } catch (err) { toast('Arquivo de backup inválido.'); }
      };
      reader.readAsText(t.files[0]);
      return;
    }
    if (t.dataset.game || t.dataset.pid) {
      setTimeout(() => {
        const id = document.activeElement && document.activeElement.id;
        const wasDone = canDraw();
        render();
        if (id) { const el = document.getElementById(id); if (el) el.focus(); }
        if (t.dataset.game && wasDone && !finished()) toast(`Rodada ${lastRound().n} completa! Sorteio da próxima liberado.`);
        if (t.dataset.game && finished()) toast('🏆 Torneio encerrado!');
      }, 0);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.classList.contains('score')) {
      const inputs = [...document.querySelectorAll('input.score')];
      const next = inputs[inputs.indexOf(e.target) + 1];
      if (next) next.focus(); else e.target.blur();
    }
  });

  // expõe funções puras para testes automatizados
  window.__torneio = { get state() { return S; }, standings, drawRound, actions };

  render();
})();
