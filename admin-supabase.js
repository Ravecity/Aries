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

  const fm = (n) => "$" + Number(n || 0).toLocaleString("en-US", {minimumFractionDigits: 2, maximumFractionDigits: 2});

  // 3. Fetch Live Prices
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
    } catch(e) { console.warn("Could not fetch prices"); }
  }

  // 4. Fetch Real Users
  async function loadData() {
    const { data: profiles, error } = await _supabase.from('profiles').select('*').order('created_at', { ascending: false });
    if (error) console.error(error);
    
    U = (profiles || []).map(p => {
      let uiStatus = 'pending';
      if (p.status === 'approved') uiStatus = 'accepted';
      if (p.status === 'rejected') uiStatus = 'declined';
      if (p.status === 'suspended') uiStatus = 'suspended';

      return {
        id: p.id, name: p.display_name || 'Unknown User', email: p.email,
        phone: p.phone || '', country: p.country || '', city: p.city || '',
        role: p.role || 'user', rawStatus: p.status, cash: p.cash || 0,
        joined: new Date(p.created_at).getTime(), appr: uiStatus
      };
    });
  }

  // 5. Manage User Modal
  window.openManageUser = (id) => {
    const user = U.find(u => u.id === id);
    if(!user) return;

    const modal = document.createElement('dialog');
    modal.className = 'modal';
    modal.style.cssText = 'margin:auto;width:min(440px,92vw);border:1px solid var(--line);border-radius:24px;background:#0c2a23;color:var(--paper);padding:24px;';
    modal.innerHTML = `
      <h2 style="margin-top:0">Manage: ${user.name}</h2>
      <p class="mut" style="margin-bottom:20px">${user.email}</p>
      
      <div style="background:rgba(255,255,255,0.05);padding:14px;border-radius:12px;margin-bottom:16px;">
        <label style="margin:0">Account Balance (USD)
          <input type="number" step="0.01" id="m-cash" value="${user.cash}" style="font-size:1.2rem;font-weight:bold;color:var(--lime);">
        </label>
      </div>

      <label>Display Name<input type="text" id="m-name" value="${user.name}"></label>
      <label>Phone<input type="text" id="m-phone" value="${user.phone}"></label> 
      
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <label>Country<input type="text" id="m-country" value="${user.country}"></label>
        <label>City<input type="text" id="m-city" value="${user.city}"></label>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <label>Role<select id="m-role">
          <option value="user" ${user.role==='user'?'selected':''}>User</option> 
          <option value="admin" ${user.role==='admin'?'selected':''}>Admin</option>
        </select></label>
        <label>Status<select id="m-status">
          <option value="pending" ${user.rawStatus==='pending'?'selected':''}>Pending</option>
          <option value="approved" ${user.rawStatus==='approved'?'selected':''}>Approved</option>
          <option value="rejected" ${user.rawStatus==='rejected'?'selected':''}>Rejected</option>
          <option value="suspended" ${user.rawStatus==='suspended'?'selected':''}>Suspended</option>
        </select></label>
      </div>

      <div class="row" style="margin-top:20px;justify-content:flex-end">
        <button class="btn ghost" onclick="this.closest('dialog').close()">Cancel</button>
        <button class="btn" id="m-save">Save Changes</button>
      </div>
    `;
    document.body.appendChild(modal);
    modal.showModal();

    document.getElementById('m-save').onclick = async () => {
      const updates = {
        display_name: document.getElementById('m-name').value,
        phone: document.getElementById('m-phone').value,
        country: document.getElementById('m-country').value,
        city: document.getElementById('m-city').value,
        role: document.getElementById('m-role').value,
        status: document.getElementById('m-status').value,
        cash: parseFloat(document.getElementById('m-cash').value) || 0
      };
      document.getElementById('m-save').disabled = true;
      document.getElementById('m-save').textContent = 'Saving...';
      const { error } = await _supabase.from('profiles').update(updates).eq('id', user.id);
      
      if (error) {
        alert("Error saving: " + error.message);
        document.getElementById('m-save').disabled = false;
        document.getElementById('m-save').textContent = 'Save Changes';
      } else {
        modal.close(); await loadData(); renderUI();
      }
    };
  };

  // 6. Render UI
  function renderUI() {
    const view = location.hash ? location.hash.slice(1) : 'overview';
    document.getElementById('title').textContent = view.charAt(0).toUpperCase() + view.slice(1);
    const container = document.getElementById('view');
    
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
      const totalUsers = U.length;
      const pending = U.filter(u => u.appr === 'pending').length;
      const active = U.filter(u => u.appr === 'accepted').length;
      const totalCash = U.reduce((sum, u) => sum + u.cash, 0);
      const topMovers = Object.entries(COINS).map(([id, c]) => ({ id, ...c })).sort((a, b) => Math.abs(b.change) - Math.abs(a.change)).slice(0, 4);
      const recentUsers = U.slice(0, 4);
      const recentActs = U.slice(0, 5).map(u => ({
        time: u.joined, text: `<b>${u.name}</b> submitted an application`,
        badge: u.appr === 'pending' ? '<span class="pill pending">Pending</span>' : (u.appr === 'accepted' ? '<span class="pill active">Approved</span>' : '<span class="pill declined">Declined</span>')
      }));

      container.innerHTML = `
        <div class="grid">
          <div class="kpi"><span>Total Registered Users</span><b>${totalUsers}</b></div>
          <div class="kpi"><span>Pending Approvals</span><b>${pending}</b></div> 
          <div class="kpi"><span>Active Traders</span><b>${active}</b></div>
          <div class="kpi"><span>Total User Cash</span><b style="color:var(--lime)">${fm(totalCash)}</b></div>
        </div>
        <div class="two">
          <div class="card">
            <div class="bar" style="margin-bottom:12px"><h2 style="margin:0">Market Trends</h2><a href="#markets" style="font-size:0.85rem;color:var(--lime);text-decoration:none;">View All &rarr;</a></div>
            <div class="tw">
              <table><tr><th>Coin</th><th>Price</th><th>24h Change</th></tr>
                ${topMovers.map(c => `<tr><td><b>${c.name}</b></td><td>$${c.price.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: c.price < 10 ? 4 : 2})}</td><td class="${c.change >= 0 ? 'up' : 'dn'}">${c.change >= 0 ? '▲' : '▼'} ${Math.abs(c.change).toFixed(2)}%</td></tr>`).join('')}
              </table>
            </div>
          </div>
          <div class="card">
            <div class="bar" style="margin-bottom:12px"><h2 style="margin:0">Recent Users</h2><a href="#users" style="font-size:0.85rem;color:var(--lime);text-decoration:none;">View All &rarr;</a></div>
            <div class="tw">
              <table><tr><th>Name</th><th>Balance</th><th>Status</th></tr>
                ${recentUsers.map(u => `<tr><td><b>${u.name}</b></td><td>${fm(u.cash)}</td><td><span class="pill ${u.appr}">${u.appr === 'accepted' ? 'Active' : u.appr}</span></td></tr>`).join('')}
              </table>
            </div>
          </div>
        </div>
        <div class="card">
          <h2>Recent Activity</h2>
          <ul class="plain" style="list-style:none;padding:0">
            ${recentActs.map(a => `<li style="padding:12px 0;border-top:1px solid var(--line);display:flex;justify-content:space-between;align-items:center"><div>${a.text} <span class="mut" style="display:block;font-size:0.8rem;margin-top:2px;">${new Date(a.time).toLocaleString()}</span></div><div>${a.badge}</div></li>`).join('')}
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
            <table><tr><th>Name</th><th>Email</th><th>Date Joined</th><th>Actions</th></tr>
              ${pending.length ? pending.map(u => `<tr><td><b>${u.name}</b></td><td>${u.email}</td><td>${new Date(u.joined).toLocaleDateString()}</td><td><button class="btn sm" onclick="decide('${u.id}', 'approved')">Approve</button><button class="btn danger sm" onclick="decide('${u.id}', 'rejected')">Decline</button><button class="btn ghost sm" onclick="openManageUser('${u.id}')">Manage</button></td></tr>`).join('') : '<tr><td colspan="4">No pending applications.</td></tr>'} 
            </table>
          </div>
        </div>
      `;
    } else if (view === 'users') {
      container.innerHTML = `
        <div class="card">
          <h2>All Users (${U.length})</h2>
          <div class="tw">
            <table><tr><th>Name</th><th>Email</th><th>Balance</th><th>Role</th><th>Status</th><th>Actions</th></tr>
              ${U.length ? U.map(u => `<tr><td><b>${u.name}</b></td><td>${u.email}</td><td style="font-weight:bold;color:var(--lime)">${fm(u.cash)}</td><td><span class="pill" style="border-color:#444">${u.role.toUpperCase()}</span></td><td><span class="pill ${u.appr}">${u.appr === 'accepted' ? 'Active' : u.appr}</span></td><td><button class="btn sm" onclick="openManageUser('${u.id}')">Manage</button></td></tr>`).join('') : '<tr><td colspan="6">No users found.</td></tr>'}
            </table>
          </div>
        </div>
      `;
    } else if (view === 'markets') {
      container.innerHTML = `
        <div class="card">
          <div class="bar" style="margin-bottom:16px"><h2 style="margin:0">Market Prices</h2><button class="btn ghost sm" onclick="refreshMarkets()">Refresh Prices</button></div>
          <div class="tw">
            <table><tr><th>Coin</th><th>Symbol</th><th>Price (USD)</th><th>24h Change</th><th>Status</th></tr>
              ${Object.entries(COINS).map(([id, c]) => `<tr><td><b>${c.name}</b></td><td>${c.symbol}</td><td>${c.price ? '$' + c.price.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: c.price < 10 ? 4 : 2}) : 'Loading...'}</td><td class="${c.change >= 0 ? 'up' : 'dn'}">${c.price ? (c.change >= 0 ? '▲' : '▼') + ' ' + Math.abs(c.change).toFixed(2) + '%' : '–'}</td><td><span class="pill active">Tradable</span></td></tr>`).join('')}
            </table>
          </div>
        </div>
      `;
    } else if (view === 'settings') {
      container.innerHTML = `<div class="card"><p>Loading settings...</p></div>`;
      _supabase.from('platform_settings').select('*').eq('id', 1).single().then(({data: settings, error}) => {
        if (error) {
          container.innerHTML = `<div class="card"><p style="color:red;">Error loading settings: ${error.message}</p></div>`;
          return;
        }
        container.innerHTML = `
          <div class="card">
            <h2>Platform Settings</h2>
            <label>Deposit Crypto Wallet Address
              <input type="text" id="wallet-address" value="${settings?.crypto_address || ''}" placeholder="Enter USDT/BTC wallet address" style="font-family:monospace;">
            </label>
            <p class="mut">This address will be shown to users when they select the "Crypto" deposit method.</p>
            <button class="btn" onclick="saveSettings()" id="save-btn">Save Address</button>
            <p id="settings-msg" class="mut" style="color:var(--lime);margin-top:12px;"></p>
          </div>
        `;
      });
    } else {
      container.innerHTML = `<div class="card"><h2>This section is under construction.</h2></div>`;
    }
  }

  window.saveSettings = async () => {
    const addr = document.getElementById('wallet-address').value;
    const msg = document.getElementById('settings-msg');
    const btn = document.getElementById('save-btn');
    
    msg.textContent = "Saving...";
    msg.style.color = "var(--muted)";
    btn.disabled = true;
    
    const { error } = await _supabase.from('platform_settings').update({ crypto_address: addr }).eq('id', 1);
    
    btn.disabled = false;
    if (error) { 
      msg.textContent = "Error: " + error.message; 
      msg.style.color = "#ff6b69"; 
    } else { 
      msg.textContent = "Address saved successfully!"; 
      msg.style.color = "var(--lime)"; 
    }
  };

  window.decide = async (id, status) => {
    await _supabase.from('profiles').update({ status }).eq('id', id);
    await loadData(); renderUI();
  };

  window.refreshMarkets = async () => {
    document.getElementById('view').innerHTML = '<div class="card"><p>Fetching live prices...</p></div>';
    await fetchPrices(); renderUI();
  };

  window.addEventListener('hashchange', renderUI);
  await loadData(); await fetchPrices(); renderUI();
});
