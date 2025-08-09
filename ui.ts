import { sb, sendMagicLink, signInGM, signOut } from './supabase';
import { state, loadLastIds, saveLastIds } from './state';
import { loadTech } from './db';

const q = (id: string) => document.getElementById(id)!;

/**
 * Initialize the user interface. This function builds the sidebar and canvas
 * structure, wires up event handlers, restores persisted IDs, and attempts
 * to load the tech tree either from Supabase or from a fallback dataset.
 */
export async function initUI() {
  // Create skeleton markup for the page
  q('app').innerHTML = `
  <div class="app">
    <aside>
      <div class="sidebar-section">
        <h2>Korrath Tech Tree</h2>
        <div class="mode-toggle">
          <button id="btnGroup" class="active">Group Tree</button>
          <button id="btnPersonal">Personal Tree</button>
        </div>
      </div>
      <div class="sidebar-section">
        <h3>IDs</h3>
        <div class="kvar">
          <label>Campaign ID <input id="campaignId" placeholder="uuid" /></label>
          <label>Character ID <input id="characterId" placeholder="uuid (optional)" /></label>
          <button id="btnRemember">Remember IDs</button>
        </div>
      </div>
      <div class="sidebar-section">
        <h3>Auth</h3>
        <div class="kvar">
          <button id="btnMagic">Player: Send Magic Link</button>
          <button id="btnGM">GM: Email/Password</button>
          <button id="btnSignOut" style="display:none">Sign Out</button>
        </div>
      </div>
    </aside>
    <main>
      <header>
        <div class="title">Mode: <span id="modeLabel">Group</span></div>
        <div class="controls">
          <button id="btnAddGroupPts">+1 Group Pt</button>
          <button id="btnAddPersonalPts">+1 Personal Pt</button>
        </div>
      </header>
      <div class="alert" id="connAlert"></div>
      <div class="canvas-wrap" id="canvasWrap">
        <div class="canvas" id="canvas">
          <svg class="edges" id="edgeLayer"></svg>
          <div class="grid" id="grid"></div>
        </div>
      </div>
      <div class="footer">
        <div><span id="sbDot" class="status-dot"></span>
             <span class="status-text" id="sbStatus">Supabase: connecting…</span></div>
      </div>
    </main>
  </div>`;

  // Restore saved IDs and populate inputs
  loadLastIds();
  (q('campaignId') as HTMLInputElement).value = state.campaignId;
  (q('characterId') as HTMLInputElement).value = state.characterId;

  // Mode toggles
  q('btnGroup')!.onclick = () => {
    state.mode = 'group';
    q('modeLabel').textContent = 'Group';
    q('btnGroup').classList.add('active');
    q('btnPersonal').classList.remove('active');
    render();
  };
  q('btnPersonal')!.onclick = () => {
    state.mode = 'personal';
    q('modeLabel').textContent = 'Personal';
    q('btnPersonal').classList.add('active');
    q('btnGroup').classList.remove('active');
    render();
  };

  // Remember IDs
  q('btnRemember')!.onclick = () => {
    state.campaignId = (q('campaignId') as HTMLInputElement).value.trim();
    state.characterId = (q('characterId') as HTMLInputElement).value.trim();
    saveLastIds();
    alert('IDs saved locally');
  };

  // Player magic link
  q('btnMagic')!.onclick = async () => {
    const email = prompt('Enter your email for the magic link:');
    if (!email) return;
    try {
      await sendMagicLink(email.trim());
      alert('Magic link sent. Check your email.');
    } catch (e: any) {
      alert('Failed to send magic link: ' + (e.message || e));
    }
  };

  // GM login
  q('btnGM')!.onclick = async () => {
    const email = prompt('GM email:');
    const password = email ? prompt('GM password:') : null;
    if (!email || !password) return;
    try {
      await signInGM(email.trim(), password);
      await fetchAndRender();
      setSignedInUI(true);
    } catch (e: any) {
      alert('Failed to sign in: ' + (e.message || e));
    }
  };

  // Sign out
  q('btnSignOut')!.onclick = async () => {
    await signOut();
    setSignedInUI(false);
    alert('Signed out');
  };

  // Listen to auth state changes (for magic link redirect)
  sb.auth.onAuthStateChange(async (_evt, session) => {
    setSignedInUI(!!session?.user);
    if (session?.user) await fetchAndRender();
  });

  // Initial auth state
  const { data } = await sb.auth.getSession();
  setSignedInUI(!!data.session?.user);
  await fetchAndRender();
}

/**
 * Toggle UI elements based on whether a user is signed in.
 */
function setSignedInUI(signedIn: boolean) {
  (q('btnSignOut') as HTMLButtonElement).style.display = signedIn ? 'inline-block' : 'none';
  const st = q('sbStatus');
  const dot = q('sbDot');
  st.textContent = signedIn ? 'Signed in' : 'Not signed in';
  dot.classList.remove('ok', 'warn');
  dot.classList.add(signedIn ? 'ok' : 'warn');
}

/**
 * Fetch the tech tree and render the UI. If the fetch fails (e.g. not signed in),
 * populate the tree with a minimal fallback dataset so the UI still functions.
 */
async function fetchAndRender() {
  try {
    await loadTech();
  } catch {
    // fallback: minimal sample for offline mode
    state.tech = [
      { id: 'G1-sample', type: 'group', tier: 1, name: 'Sample Group', cost: 1, branch: 'Misc', desc: 'Sample node', req: [] },
      { id: 'P1-sample', type: 'personal', tier: 1, name: 'Sample Personal', cost: 1, branch: 'Misc', desc: 'Sample node', req: [] }
    ];
  }
  render();
}

/**
 * Render the tech tree grid for the current mode. This function organizes nodes by
 * tier and branch, then displays them in columns with basic information.
 * Unlocking and point logic can be added in future iterations.
 */
export function render() {
  const grid = q('grid');
  grid.innerHTML = '';
  const list = state.tech.filter(n => n.type === state.mode);
  const tiers = Array.from(new Set(list.map(n => n.tier))).sort((a, b) => a - b);
  const byTier = new Map<number, typeof list>();
  tiers.forEach(t => byTier.set(t, [] as any));
  list.forEach(n => byTier.get(n.tier)!.push(n));
  for (const [t, arr] of byTier) arr.sort((a, b) => {
    return a.branch.localeCompare(b.branch) || a.name.localeCompare(b.name);
  });
  for (const t of tiers) {
    const col = document.createElement('div');
    col.className = 'tier-col';
    const label = document.createElement('div');
    label.className = 'tier-label';
    label.textContent = `Tier ${t}`;
    col.appendChild(label);
    const nc = document.createElement('div');
    nc.className = 'node-col';
    (byTier.get(t) || []).forEach(node => {
      const div = document.createElement('div');
      div.className = 'node';
      div.dataset.nodeId = node.id;
      div.innerHTML = `
        <div class="name">${node.name}</div>
        <div class="desc">${node.desc}</div>
        <div class="meta">
          <span class="tag">Tier ${node.tier}</span>
          <span class="tag">${node.branch}</span>
          <span class="tag cost">Cost: ${node.cost}</span>
        </div>`;
      nc.appendChild(div);
    });
    col.appendChild(nc);
    grid.appendChild(col);
  }
}