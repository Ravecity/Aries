document.addEventListener('DOMContentLoaded', async () => {
  // 1. Security Check: Is this user actually an admin?
  const { data: { session } } = await _supabase.auth.getSession();
  if (!session) { window.location.href = 'admin-login.html'; return; }
  
  const { data: myProfile } = await _supabase.from('profiles').select('role').eq('id', session.user.id).single();
  if (!myProfile || myProfile.role !== 'admin') {
    document.body.innerHTML = '<h1 style="color:white;text-align:center;margin-top:20vh;font-family:sans-serif;">Access Denied. Admin only.</h1>';
    setTimeout(() => window.location.href = 'admin-login.html', 2000);
    return;
  }

  // 2. Override the main data loading function
  window.load = async function() {
    const toggle = document.querySelector('.seg');
    if(toggle) toggle.style.display = 'none';
    const banner = document.getElementById('banner');
    if(banner) banner.textContent = "Live Data: Connected to Supabase";

    const { data, error } = await _supabase.from('profiles').select('*').order('created_at', { ascending: false });
    if (error) console.error(error);
    
    window.U = (data || []).map(p => {
      let uiStatus = 'pending';
      if (p.status === 'approved') uiStatus = 'accepted';
      if (p.status === 'rejected') uiStatus = 'declined';

      return {
        id: p.id,
        name: p.display_name || 'Unknown User',
        email: p.email,
        joined: new Date(p.created_at).getTime(),
        last: new Date(p.created_at).getTime(),
        method: 'email',
        age: true,
        start: 0.99, cash: 0.99, flow: 0, hold: {}, trades: [], funds: [], chatQ: 0,
        appr: uiStatus,
        apprInfo: { reason: '', by: 'Admin' }
      };
    });
  };

  // 3. Override the Approve/Decline function
  window.decide = async function(ids, action, reason, msg) {
    let dbStatus = 'pending';
    if (action === 'accepted') dbStatus = 'approved';
    if (action === 'declined') dbStatus = 'rejected';
    
    for (let id of ids) {
      const { error } = await _supabase.from('profiles').update({ status: dbStatus }).eq('id', id);
      if (error) alert("Error updating: " + error.message);
    }
    
    await window.load(); 
    window.show();
    const dr = document.getElementById('dr');
    if(dr && dr.open) dr.close();
  };

  // 4. Handle suspend/flag
  window.setStatus = async function(id, to) {
    let dbStatus = to === 'flagged' ? 'pending' : (to === 'suspended' ? 'rejected' : 'pending');
    await _supabase.from('profiles').update({ status: dbStatus }).eq('id', id);
    await window.load();
    window.show();
  };

  // 5. Initial Load
  await window.load();
  window.show();
});
