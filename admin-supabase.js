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

  // 3. Fetch Real Data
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

  // 4. Render UI
  function renderUI() {
    const view = location.hash ? location.hash.slice(1) : 'overview';
    document.getElementById('title').textContent = view.charAt(0).toUpperCase() + view.slice(1);
    const container = document.getElementById('view');
    
    // UI Banner
    const banner = document.getElementById('banner');
    if(banner) {
      banner.textContent = "Live Database: Showing real users and activity.";
      banner.style.background = "rgba(32, 146, 97, 0.2)";
      banner.style.borderColor = "#209261";
      banner.style.color = "#a7f3d0";
    }
    const toggle = document.querySelector('.seg');
    if(toggle) toggle.style.display = 'none';

    if (view === 'applications') {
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
              ${approved.map(u => `
                <tr>
                  <td><b>${u.name}</b></td>
                  <td>${u.email}</td>
                  <td>${new Date(u.joined).toLocaleDateString()}</td>
                  <td><span class="pill active">Active</span></td>
                </tr>
              `).join('')}
            </table>
          </div>
        </div>
      `;
    } else {
      container.innerHTML = `<div class="card"><h2>Welcome to the Admin Console</h2><p>Select a tab on the left to manage your platform.</p></div>`;
    }
  }

  // 5. Handle Approvals
  window.decide = async (id, status) => {
    await _supabase.from('profiles').update({ status }).eq('id', id);
    await loadData();
    renderUI();
  };

  window.addEventListener('hashchange', renderUI);

  // 6. Initialize
  await loadData();
  renderUI();
});
