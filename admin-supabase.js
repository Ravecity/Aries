document.addEventListener('DOMContentLoaded', async () => {
  // 1. Security Check: Is this user actually an admin?
  const { data: { session } } = await _supabase.auth.getSession();
  if (!session) { window.location.href = 'login.html'; return; }
  
  const { data: profile } = await _supabase.from('profiles').select('role').eq('id', session.user.id).single();
  if (!profile || profile.role !== 'admin') {
    document.body.innerHTML = '<h1 style="color:white;text-align:center;margin-top:20vh;font-family:sans-serif;">Access Denied. Admin only.</h1>';
    return;
  }

  // 2. Override the data loading function to fetch from Supabase
  window.load = async function() {
    // Hide the "Sample data" toggle since we are using real data now
    const toggle = document.querySelector('.seg');
    if(toggle) toggle.style.display = 'none';
    const banner = document.getElementById('banner');
    if(banner) banner.textContent = "Live Data: Connected to Supabase";

    const { data, error } = await _supabase.from('profiles').select('*').order('created_at', { ascending: false });
    if (error) console.error(error);
    
    // Map Supabase data to the format admin.html expects
    window.U = (data || []).map(p => ({
      id: p.id,
      name: p.display_name || 'Unknown User',
      email: p.email,
      joined: new Date(p.created_at).getTime(),
      last: new Date(p.created_at).getTime(),
      start: 0.99, cash: 0.99, flow: 0, hold: {}, trades: [], funds: [], chatQ: 0,
      method: 'email', age: true,
      // Map Supabase status ('approved','rejected','pending') to admin UI status ('accepted','declined','pending')
      appr: p.status === 'approved' ? 'accepted' : (p.status === 'rejected' ? 'declined' : 'pending'),
      apprInfo: { reason: '', by: 'System' }
    }));
  };

  // 3. Override the Approve/Decline function to save to Supabase
  window.decide = async function(ids, s, reason, msg) {
    // Map the admin UI status back to Supabase status
    const dbStatus = s === 'accepted' ? 'approved' : (s === 'declined' ? 'rejected' : 'pending');
    
    for (let id of ids) {
      const { error } = await _supabase.from('profiles').update({ status: dbStatus }).eq('id', id);
      if (error) alert("Error updating: " + error.message);
    }
    
    // Reload data and refresh the UI
    await window.load(); 
    window.show();
    if(document.getElementById('dr').open) document.getElementById('dr').close();
  };

  // 4. Initial Data Fetch & Render
  await window.load();
  window.show();
});
