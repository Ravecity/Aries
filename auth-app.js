async function checkAuth() {
  const { data: { session }, error: sessionError } = await _supabase.auth.getSession();
  
  if (sessionError || !session) {
    window.location.href = 'login.html';
    return;
  }

  const { data: profile, error: profileError } = await _supabase
    .from('profiles')
    .select('status, display_name')
    .eq('id', session.user.id)
    .single();

  if (profileError || !profile) {
    alert("Could not load user profile.");
    await _supabase.auth.signOut();
    window.location.href = 'login.html';
    return;
  }

  if (profile.status !== 'approved') {
    // Hide the dashboard and show a holding screen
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

  console.log("User is approved! Loading dashboard...");
  // Optional: Update the UI name
  if(document.getElementById('uN')) document.getElementById('uN').textContent = profile.display_name;
}

// Run when the page loads
checkAuth();
