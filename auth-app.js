async function checkAuth() {
  const { data: { session }, error: sessionError } = await _supabase.auth.getSession();
  
  if (sessionError || !session) {
    window.location.href = 'login.html';
    return;
  }

  const { data: profile, error: profileError } = await _supabase
    .from('profiles')
    .select('status, display_name, role, cash, holdings')
    .eq('id', session.user.id)
    .single();

  if (profileError || !profile) {
    alert("Could not load user profile.");
    await _supabase.auth.signOut();
    window.location.href = 'login.html';
    return;
  }

  if (profile.status !== 'approved') {
    document.body.innerHTML = `
      <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;background:#161616;color:#FDFDFD;font-family:sans-serif;text-align:center;padding:20px;">
        <div style="background:#013F32;padding:40px;border-radius:24px;max-width:400px;border:1px solid #333;">
          <h1 style="color:#E7FE25;margin-bottom:10px;font-size:1.5rem;">Access Pending</h1>
          <p style="margin-bottom:20px;line-height:1.5;color:#d0d0d0;">Your account is currently <b>${profile.status}</b>. An administrator must approve your account before you can access the dashboard.</p>
          <button onclick="_supabase.auth.signOut().then(() => window.location.href='login.html')" style="background:#E7FE25;color:#161616;border:none;padding:10px 20px;border-radius:99px;font-weight:bold;cursor:pointer;width:100%;">Sign Out</button>
        </div>
      </div>
    `;
    return;
  }

  // Fetch their real trade history
  const { data: trades } = await _supabase
    .from('trades')
    .select('*')
    .eq('user_id', session.user.id)
    .order('created_at', { ascending: true });

  console.log("User is approved! Loading dashboard...");
  
  // OVERRIDE LOCAL MOCK DATA WITH REAL SUPABASE DATA
  if (window.S) {
    window.S.cash = Number(profile.cash) || 0;
    window.S.start = Number(profile.cash) || 0; 
    
    // 1. Sync the real profile name and email to the local memory
    window.S.profile = window.S.profile || {};
    window.S.profile.name = profile.display_name || 'User';
    window.S.profile.email = session.user.email || 'No email added';
    
    // 2. Format holdings to match what the UI expects
    const formattedHold = {};
    for (const [coin, qty] of Object.entries(profile.holdings || {})) {
      if (qty > 0) formattedHold[coin] = { qty: Number(qty), avg: 0 };
    }
    window.S.hold = formattedHold;
    
    // 3. Map database trades to the format the app expects
    window.S.trades = (trades || []).map(t => ({
      t: new Date(t.created_at).getTime(),
      id: t.coin_id,
      side: t.side,
      qty: t.quantity,
      p: t.price,
      fee: t.fee
    }));
    
    window.S.flow = 0;
    
    // 4. Trigger UI updates for both the dashboard and the profile tab
    if (typeof window.prof === 'function') {
      window.prof(); // Updates the name/email in the profile tab
    }
    if (typeof window.render === 'function') {
      window.render(); // Updates the balances and charts
    }
  }
}

checkAuth();
