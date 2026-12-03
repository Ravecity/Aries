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

  // 2. Wait for admin.html's internal script to finish, then hijack its data
  setTimeout(async () => {
    // Fetch REAL data from Supabase
    const { data: profiles } = await _supabase.from('profiles').select('*').order('created_at', { ascending: false });
    const { data: trades } = await _supabase.from('trades').select('*');

    const realUsers = (profiles || []).map(p => {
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
        start: 0.99, cash: 0.99, flow: 0, hold: {}, trades: userTrades, funds: [], chatQ: 0,
        appr: uiStatus,
        apprInfo: { reason: '', by: 'Admin' }
      };
    });

    // 3. Force the page to use our real data
    window.U = realUsers;
    window.sample = () => realUsers;
    window.localUsers = () => realUsers;
    window.SRC = "real";

    // 4. Override the page rendering function to fix the banner and hide the toggle
    const originalShow = window.show;
    window.show = function() {
      if (originalShow) originalShow();
      
      const banner = document.getElementById('banner');
      if (banner) {
        banner.textContent = "Live Database: Showing real users and activity.";
        banner.style.background = "rgba(32, 146, 97, 0.2)";
        banner.style.borderColor = "#209261";
        banner.style.color = "#a7f3d0";
      }
      const toggle = document.querySelector('.seg');
      if (toggle) toggle.style.display = 'none';
    };

    // 5. Trigger the redraw
    if (typeof window.load === 'function') window.load();
    if (typeof window.show === 'function') window.show();
  }, 100); // 100ms delay ensures the fake data loads first, then we instantly replace it

  // 6. Override Approve/Decline to save to DB
  window.decide = async function(ids, action, reason, msg) {
    let dbStatus = 'pending';
    if (action === 'accepted') dbStatus = 'approved';
    if (action === 'declined') dbStatus = 'rejected';
    
    for (let id of ids) {
      await _supabase.from('profiles').update({ status: dbStatus }).eq('id', id);
    }
    
    // Refresh page data
    window.location.reload(); 
  };
});
