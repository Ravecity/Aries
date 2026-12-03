document.addEventListener('DOMContentLoaded', async () => {
  // 1. Security Check
  const { data: { session } } = await _supabase.auth.getSession();
  if (!session) { window.location.href = 'admin-login.html'; return; }
  
  const { data: myProfile } = await _supabase.from('profiles').select('role').eq('id', session.user.id).single();
  if (!myProfile || myProfile.role !== 'admin') {
    document.body.innerHTML = '<h1 style="color:white;text-align:center;margin-top:20vh;font-family:sans-serif;">Access Denied. Admin only.</h1>';
    setTimeout(() => window.location.href = 'admin-login.html', 2000);
    return;
  }

  // 2. Global State
  let U = [];
  const COINS = {
    bitcoin: { symbol: "BTC", name: "Bitcoin", price: 0, change: 0 },
    ethereum: { symbol: "ETH", name: "Ethereum", price: 0, change: 0 },
    binancecoin: { symbol: "BNB", name: "BNB", price: 0, change: 0 },
    solana: { symbol: "SOL", name: "Solana", price: 0, change: 0 },
    ripple: { symbol: "XRP", name: "XRP", price: 0, change: 0 },
    "usd-coin": { symbol: "USDC", name: "USD Coin", price: 0, change: 0 }
  };

  // 3. Fetch Live Prices & 24h Change
  async function fetchPrices() {
    try {
      const r = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=" + Object.keys(COINS).join(",") + "&vs_currencies=usd&include_24hr_change=true");
      if (r.ok) {
        const data = await r.json();
        for (let id in data) {
          if (COINS[id]) {
            COINS[id].price = data[id].usd;
            COINS[id].change = data[id].usd_24h_change;
          }
        }
      }
    } catch(e) {
      console.warn("Could not fetch live prices");
    }
  }

  // 4. Fetch Real Users
  async function loadData() {
    const { data: profiles, error } = await _supabase.from('profiles').select('*').order('created_at', { ascending: false });
    if (error) console.error(error);
    
    U = (profiles || []).map(p => {
      let uiStatus = 'pending';
      if (p.status === 'approved') uiStatus = 'accepted';
      if (p.status === 'rejected') uiStatus = 'declined';

      return {
        id: p.id,
        name: p.display_name || 'Unknown User',
        email: p.email,
        joined: new Date(p.created_at).getTime(),
        appr: uiStatus
      };
    });
  }

  // 5. Render UI
  function renderUI() {
    const view = location.hash ? location.hash.slice(1) : 'overview';
    document.getElementById('title').textContent = view.charAt(0).toUpperCase() + view.slice(1);
    const container = document.getElementById('view');
    
    // Set Live Banner
    const banner = document.getElementById('banner');
    if(banner) {
      banner.textContent = "Live Database: Showing real users and activity.";
      banner.style.background = "rgba(32, 146, 97, 0.2)";
      banner.style.borderColor = "#209261";
      banner.style.color = "#a7f3d0";
    }
    const toggle = document.querySelector('.seg');
    if(toggle) toggle.style.display = 'none';

    if (view === 'overview') {
      // Calculate Stats
      const totalUsers = U.length;
      const pending = U.filter(u => u.appr === 'pending').length;
      const active = U.filter(u => u.appr === 'accepted').length;
      
      // Get Top Movers (sorted by absolute % change)
      const topMovers = Object.entries(COINS)
        .map(([id, c]) => ({ id, ...c }))
        .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
        .slice(0, 4); // Top 4 movers

      // Recent Users (top 4)
      const recentUsers = U.slice(0, 4);

      // Recent Activities (mix of user registrations)
      const recentActs = U.slice(0, 5).map(u => ({
        time: u.joined,
        text: `<b>${u.name}</b> submitted an application`,
        badge: u.appr === 'pending' ? '<span class="pill pending">Pending</span>' : (u.appr === 'accepted' ? '<span class="pill active">Approved</span>' : '<span class="pill declined">Declined</span>')
      }));

      container.innerHTML = `
        <div class="grid">
          <div class="kpi"><span>Total Registered Users</span><b>${totalUsers}</b></div>
          <div class="kpi"><span>Pending Approvals</span><b>${pending}</b></div>
          <div class="kpi"><span>Active Traders</span><b>${active}</b></div>
        </div>

        <div class="two">
          <!-- MARKET TRENDS -->
          <div class="card">
            <div class="bar" style="margin-bottom:12px">
              <h2 style="margin:0">Market Trends (Top Movers)</h2>
              <a href="#markets" style="font-size:0.85rem;color:var(--lime);text-decoration:none;">View All &rarr;</a>
            </div>
            <div class="tw">
              <table>
                <tr><th>Coin</th><th>Price</th><th>24h Change</th></tr>
                ${topMovers.map(c => `
                  <tr>
                    <td><b>${c.name}</b> (${c.symbol})</td>
                    <td>$${c.price.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: c.price < 10 ? 4 : 2})}</td>
                    <td class="${c.change >= 0 ? 'up' : 'dn'}">
                      ${c.change >= 0 ? '▲' : '▼'} ${Math.abs(c.change).toFixed(2)}%
                    </td>
                  </tr>
                `).join('')}
              </table>
            </div>
          </div>

          <!-- RECENT USERS -->
          <div class="card">
            <div class="bar" style="margin-bottom:12px">
              <h2 style="margin:0">Recent Users</h2>
              <a href="#users" style="font-size:0.85rem;color:var(--lime);text-decoration:none;">View All &rarr;</a>
            </div>
            <div class="tw">
              <table>
                <tr><th>Name</th><th>Email</th><th>Status</th></tr>
                ${recentUsers.map(u => `
                  <tr>
                    <td><b>${u.name}</b></td>
                    <td>${u.email}</td>
                    <td><span class="pill ${u.appr}">${u.appr === 'accepted' ? 'Active' : u.appr}</span></td>
                  </tr>
                `).join('')}
              </table>
            </div>
          </div>
        </div>

        <!-- RECENT ACTIVITY -->
        <div class="card">
          <h2>Recent Activity</h2>
          <ul class="plain" style="list-style:none;padding:0">
            ${recentActs.map(a => `
              <li style="padding:12px 0;border-top:1px solid var(--line);display:flex;justify-content:space-between;align-items:center">
                <div>${a.text} <span class="mut" style="display:block;font-size:0.8rem;margin-top:2px;">${new Date(a.time).toLocaleString()}</span></div>
                <div>${a.badge}</div>
              </li>
            `).join('')}
          </ul>
        </div>
      `;
    } 
    else if (view === 'applications') {
      const pending = U.filter(u => u.appr === 'pending');
      container.innerHTML = `
        <div class="card">
          <h2>Pending Applications (${pending.length})</h2>
          <div class="tw">
            <table>
              <tr><th>Name</th><th>Email</th><th>Date Joined</th><th>Actions</th></tr>
              ${pending.length ? pending.map(u => `
                <tr>
                  <td><b>${u.name}</b></td>
                  <td>${u.email}</td>
                  <td>${new Date(u.joined).toLocaleDateString()}</td>
                  <td>
                    <button class="btn sm" onclick="decide('${u.id}', 'approved')">Approve</button>
                    <button class="btn danger sm" onclick="decide('${u.id}', 'rejected')">Decline</button>
                  </td>
                </tr>
              `).join('') : '<tr><td colspan="4">No pending applications.</td></tr>'}
            </table>
          </div>
        </div>
      `;
    } else if (view === 'users') {
      const approved = U.filter(u => u.appr === 'accepted');
      container.innerHTML = `
        <div class="card">
          <h2>Approved Users (${approved.length})</h2>
          <div class="tw">
            <table>
              <tr><th>Name</th><th>Email</th><th>Date Joined</th><th>Status</th></tr>
              ${approved.length ? approved.map(u => `
                <tr>
                  <td><b>${u.name}</b></td>
                  <td>${u.email}</td>
                  <td>${new Date(u.joined).toLocaleDateString()}</td>
                  <td><span class="pill active">Active</span></td>
                </tr>
              `).join('') : '<tr><td colspan="4">No approved users yet.</td></tr>'}
            </table>
          </div>
        </div>
      `;
    } else if (view === 'markets') {
      container.innerHTML = `
        <div class="card">
          <div class="bar" style="margin-bottom:16px">
            <h2 style="margin:0">Market Prices</h2>
            <button class="btn ghost sm" onclick="refreshMarkets()">Refresh Prices</button>
          </div>
          <div class="tw">
            <table>
              <tr><th>Coin</th><th>Symbol</th><th>Price (USD)</th><th>24h Change</th><th>Status</th></tr>
              ${Object.entries(COINS).map(([id, c]) => `
                <tr>
                  <td><b>${c.name}</b></td>
                  <td>${c.symbol}</td>
                  <td>${c.price ? '$' + c.price.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: c.price < 10 ? 4 : 2}) : 'Loading...'}</td>
                  <td class="${c.change >= 0 ? 'up' : 'dn'}">
                    ${c.price ? (c.change >= 0 ? '▲' : '▼') + ' ' + Math.abs(c.change).toFixed(2) + '%' : '–'}
                  </td>
                  <td><span class="pill active">Tradable</span></td>
                </tr>
              `).join('')}
            </table>
          </div>
        </div>
      `;
    } else {
      container.innerHTML = `<div class="card"><h2>This section is under construction.</h2></div>`;
    }
  }

  // 6. Event Handlers
  window.decide = async (id, status) => {
    await _supabase.from('profiles').update({ status }).eq('id', id);
    await loadData();
    renderUI();
  };

  window.refreshMarkets = async () => {
    document.getElementById('view').innerHTML = '<div class="card"><p>Fetching live prices...</p></div>';
    await fetchPrices();
    renderUI();
  };

  window.addEventListener('hashchange', renderUI);

  // 7. Initialize
  await loadData();
  await fetchPrices(); 
  renderUI();
});
