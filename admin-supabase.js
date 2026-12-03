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

  // 2. Create the real data fetcher
  window.fetchRealData = async function() {
    // Fetch all real users
    const { data: profiles } = await _supabase.from('profiles').select('*').order('created_at', { ascending: false });
    // Fetch all real trades (will be empty until we build the trading engine)
    const { data: trades } = await _supabase.from('trades').select('*');

    return (profiles || []).map(p => {
      // Find this user's real trades
      const userTrades = (trades || []).filter(t => t.user_id === p.id).map(t => ({
        t: new Date(t.created_at).getTime(),
        id: t.coin_id,
        side: t.side,
        qty: t.quantity,
        p: t.price,
        fee: t.fee
      }));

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
        start: 0.99, 
        cash: 0.99, // Will be real once trading is built
        flow: 0, 
        hold: {}, 
        trades: userTrades, 
        funds: [], 
        chatQ: 0,
        appr: uiStatus,
        apprInfo: { reason: '', by: 'Admin' }
      };
    });
  };

  // 3. Override the built-in mock data functions
  window.sample = () => window.REAL_USERS || [];
  window.localUsers = () => window.REAL_USERS || [];

  // 4. Fetch data and load the page
  window.REAL_USERS = await window.fetchRealData();
  
  // Force the admin script to use our real data instead of "sample"
  window.SRC = "real"; 
  
  // Call the original load function, which will now use our overridden sample() function
  if (typeof window.load === 'function') window.load();
  if (typeof window.show === 'function') window.show();

  // 5. Clean up the UI (Remove the sample data warning and toggle)
  setTimeout(() => {
    const banner = document.getElementById('banner');
    if (banner) {
      banner.textContent = "Live Database: Showing real users and activity.";
      banner.style.background = "rgba(32, 146, 97, 0.2)";
      banner.style.borderColor = "#209261";
      banner.style.color = "#a7f3d0";
    }
    // Hide the "Sample Data" toggle button
    const toggle = document.querySelector('.seg');
    if (toggle) toggle.style.display = 'none';
  }, 100);

  // 6. Override the Approve/Decline function to save to DB
  window.decide = async function(ids, action, reason, msg) {
    let dbStatus = 'pending';
    if (action === 'accepted') dbStatus = 'approved';
    if (action === 'declined') dbStatus = 'rejected';
    
    for (let id of ids) {
      await _supabase.from('profiles').update({ status: dbStatus }).eq('id', id);
    }
    
    // Refresh the data
    window.REAL_USERS = await window.fetchRealData();
    if (typeof window.load === 'function') window.load();
    if (typeof window.show === 'function') window.show();
    
    const dr = document.getElementById('dr');
    if(dr && dr.open) dr.close();
  };

  // 7. Override suspend/flag
  window.setStatus = async function(id, to) {
    let dbStatus = to === 'flagged' ? 'pending' : (to === 'suspended' ? 'rejected' : 'pending');
    await _supabase.from('profiles').update({ status: dbStatus }).eq('id', id);
    window.REAL_USERS = await window.fetchRealData();
    if (typeof window.load === 'function') window.load();
    if (typeof window.show === 'function') window.show();
  };
});
