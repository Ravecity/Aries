document.addEventListener('DOMContentLoaded', async () => {
  // 1. Check if user is logged in and is an Admin
  const { data: { session } } = await _supabase.auth.getSession();
  if (!session) { window.location.href = 'login.html'; return; }
  
  const { data: myProfile } = await _supabase.from('profiles').select('role').eq('id', session.user.id).single();
  if (!myProfile || myProfile.role !== 'admin') {
    document.body.innerHTML = '<h1 style="color:white;text-align:center;margin-top:20vh;font-family:sans-serif;">Access Denied. Admin only.</h1>';
    return;
  }

  // 2. Override the main data loading function
  window.load = async function() {
    // Hide the sample data toggle
    const toggle = document.querySelector('.seg');
    if(toggle) toggle.style.display = 'none';
    const banner = document.getElementById('banner');
    if(banner) banner.textContent = "Live Data: Connected to Supabase";

    // Fetch all profiles from Supabase
    const { data, error } = await _supabase.from('profiles').select('*').order('created_at', { ascending: false });
    if (error) console.error(error);
    
    // Map Supabase data to the format admin.html expects
    window.U = (data || []).map(p => {
      // Map DB status ('approved', 'rejected', 'pending') to UI status ('accepted', 'declined', 'pending')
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
        // Mock data for the trading parts (since trading isn't real yet)
        start: 0.99, cash: 0.99, flow: 0, hold: {}, trades: [], funds: [], chatQ: 0,
        
        // Application Status
        appr: uiStatus,
        apprInfo: { reason: '', by: 'Admin' },
        
        // Include the new signup fields in case we want to show them later
        phone: p.phone, dob: p.dob, country: p.country, city: p.city
      };
    });
  };

  // 3. Override the Approve/Decline function
  window.decide = async function(ids, action, reason, msg) {
    // Map the UI action back to DB status
    let dbStatus = 'pending';
    if (action === 'accepted') dbStatus = 'approved';
    if (action === 'declined') dbStatus = 'rejected';
    
    // Update each selected user in Supabase
    for (let id of ids) {
      const { error } = await _supabase.from('profiles').update({ status: dbStatus }).eq('id', id);
      if (error) alert("Error updating: " + error.message);
    }
    
    // Reload data and refresh the UI
    await window.load(); 
    window.show();
    
    // Close the drawer if it's open
    const dr = document.getElementById('dr');
    if(dr && dr.open) dr.close();
  };

  // 4. Override "suspend" and "flag" actions (optional for now, but keeps UI from breaking)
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
