
// ==========================================
// JiNDO Chat - Main Application
// ==========================================

const $ = id => document.getElementById(id);

let currentUser = null;
let currentProfile = null;
let selectedUser = null;
let loginMode = false;
let messageTimer = null;

const db = window.db;

// ==========================================
// Helpers
// ==========================================

function showAuthMessage(message, color = "") {
  const el = $("authMessage");
  if (!el) return;
  el.textContent = message;
  el.style.color = color || "";
}

function notify(message) {
  alert(message);
}

function requireLogin() {
  if (!currentUser) {
    openModal("accountModal");
    showAuthMessage("سجل الدخول أولاً.");
    return false;
  }
  return true;
}

function openModal(id) {
  $(id)?.classList.remove("hidden");
}

function closeModal(id) {
  $(id)?.classList.add("hidden");
}

function escapeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

document.querySelectorAll("[data-close]").forEach(button => {
  button.addEventListener("click", () => {
    closeModal(button.dataset.close);
  });
});

// ==========================================
// Account UI
// ==========================================

function showLoggedIn(profile) {
  $("guestAccount").classList.add("hidden");
  $("myAccount").classList.remove("hidden");

  $("profileName2").textContent = profile.display_name;
  $("profileCode2").textContent = profile.user_code;
  $("profileAvatar2").textContent =
    profile.display_name.charAt(0).toUpperCase();

  $("accountBtn").classList.add("hidden");
  $("logoutBtn").classList.remove("hidden");

  $("displayMyCode").textContent = profile.user_code;

  $("registerFields").classList.add("hidden");
  $("loginFields").classList.add("hidden");
  $("registerBtn").classList.add("hidden");
  $("loginBtn").classList.add("hidden");
  $("switchAuth").classList.add("hidden");

  $("welcome").classList.remove("hidden");
  $("conversation").classList.add("hidden");

  closeModal("accountModal");
}

function showLoggedOut() {
  $("guestAccount").classList.remove("hidden");
  $("myAccount").classList.add("hidden");

  $("profileName").textContent = "زائر";
  $("profileCode").textContent = "غير مسجل";
  $("profileAvatar").textContent = "J";

  $("accountBtn").classList.remove("hidden");
  $("logoutBtn").classList.add("hidden");

  $("registerFields").classList.remove("hidden");
  $("loginFields").classList.add("hidden");
  $("registerBtn").classList.remove("hidden");
  $("loginBtn").classList.add("hidden");
  $("switchAuth").classList.remove("hidden");

  $("authTitle").textContent = "إنشاء حساب جديد";
  $("welcome").classList.remove("hidden");
  $("conversation").classList.add("hidden");

  $("friendsList").innerHTML =
    '<p class="empty">سجل الدخول لعرض أصدقائك.</p>';

  selectedUser = null;
  currentProfile = null;
  currentUser = null;

  if (messageTimer) clearInterval(messageTimer);
}

// ==========================================
// Authentication
// ==========================================

$("accountBtn").onclick = () => openModal("accountModal");
$("welcomeAccount").onclick = () => openModal("accountModal");

$("switchAuth").onclick = () => {
  loginMode = !loginMode;

  $("registerFields").classList.toggle("hidden", loginMode);
  $("loginFields").classList.toggle("hidden", !loginMode);
  $("registerBtn").classList.toggle("hidden", loginMode);
  $("loginBtn").classList.toggle("hidden", !loginMode);

  $("authTitle").textContent =
    loginMode ? "تسجيل الدخول" : "إنشاء حساب جديد";

  $("switchAuth").textContent = loginMode
    ? "ليس لديك حساب؟ إنشاء حساب"
    : "لدي حساب بالفعل؟ تسجيل الدخول";

  showAuthMessage("");
};

$("registerBtn").onclick = async () => {
  if (!db) return showAuthMessage("إعدادات Supabase غير مكتملة.");

  const name = $("regName").value.trim();
  const email = $("regEmail").value.trim();
  const password = $("regPassword").value;

  if (!name || !email || !password)
    return showAuthMessage("املأ جميع البيانات.");

  if (name.length < 3)
    return showAuthMessage("الاسم يجب أن يكون 3 أحرف على الأقل.");

  if (password.length < 8)
    return showAuthMessage("كلمة المرور يجب أن تكون 8 أحرف على الأقل.");

  $("registerBtn").disabled = true;
  showAuthMessage("جاري إنشاء الحساب...");

 try {
    const { data, error } = await db.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: name },
        emailRedirectTo: "https://elbisymostafas-source.github.io/jindo-chat/"
      }
    });

    if (error) throw error;

    if (data.session) {
      await loadProfile(data.user);
    } else {
      showAuthMessage(
        "تم إنشاء الحساب! افتح بريدك واضغط رابط التأكيد ثم سجل الدخول.",
        "#22c55e"
      );
    }
  } catch (error) {
    showAuthMessage("خطأ: " + error.message);
  } finally {
    $("registerBtn").disabled = false;
  }
};
$("loginBtn").onclick = async () => {
  if (!db) return showAuthMessage("إعدادات Supabase غير مكتملة.");

  const email = $("loginEmail").value.trim();
  const password = $("loginPassword").value;

  if (!email || !password)
    return showAuthMessage("اكتب البريد وكلمة المرور.");

  $("loginBtn").disabled = true;
  showAuthMessage("جاري تسجيل الدخول...");

  try {
    const { data, error } = await db.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;
    await loadProfile(data.user);
  } catch (error) {
    showAuthMessage("تعذر تسجيل الدخول: " + error.message);
  } finally {
    $("loginBtn").disabled = false;
  }
};

async function loadProfile(user) {
  const { data, error } = await db
    .from("profiles")
    .select("id, display_name, user_code, avatar_url")
    .eq("id", user.id)
    .single();

  if (error) {
    showAuthMessage("تعذر تحميل الملف الشخصي: " + error.message);
    return;
  }

  currentUser = user;
  currentProfile = data;

  showLoggedIn(data);
  applySettings();
  $("settingsName").value = data.display_name;

  await loadFriends();
  showAuthMessage("أهلاً بك في JiNDO Chat!", "#22c55e");
}

async function restoreSession() {
  if (!db) {
    console.error("Supabase is not configured.");
    return;
  }

  const { data, error } = await db.auth.getSession();

  if (error) {
    console.error(error.message);
    return;
  }

  if (data.session) {
    await loadProfile(data.session.user);
  } else {
    showLoggedOut();
  }
}

// ==========================================
// User code
// ==========================================

async function copyCode(code) {
  try {
    await navigator.clipboard.writeText(code);
    return true;
  } catch {
    return false;
  }
}

$("copyCode").onclick = async () => {
  if (!currentProfile) return;
  const success = await copyCode(currentProfile.user_code);
  notify(success ? "تم نسخ الكود!" : "تعذر النسخ.");
};

$("myCodeBtn").onclick = () => {
  if (!requireLogin()) return;
  $("displayMyCode").textContent = currentProfile.user_code;
  openModal("codeModal");
};

$("copyMyCode").onclick = async () => {
  if (!currentProfile) return;
  const success = await copyCode(currentProfile.user_code);
  notify(success ? "تم نسخ الكود!" : "تعذر النسخ.");
};

// ==========================================
// Search users
// ==========================================

$("searchBtn").onclick = () => {
  if (!requireLogin()) return;

  $("searchCode").value = "";
  $("searchResult").textContent = "";
  $("sendFriendRequestBtn").classList.add("hidden");
  selectedUser = null;

  openModal("searchModal");
};

$("findUserBtn").onclick = async () => {
  if (!requireLogin()) return;

  const code = $("searchCode").value.trim().toUpperCase();

  if (!/^JND-\d{6}$/.test(code)) {
    $("searchResult").textContent = "اكتب كوداً صحيحاً مثل JND-123456";
    return;
  }

  if (code === currentProfile.user_code) {
    $("searchResult").textContent = "هذا كود حسابك أنت!";
    return;
  }

  $("findUserBtn").disabled = true;
  $("searchResult").textContent = "جاري البحث...";

  try {
    const { data, error } = await db
      .from("profiles")
      .select("id, display_name, user_code")
      .eq("user_code", code)
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      selectedUser = null;
      $("searchResult").textContent = "لم يتم العثور على المستخدم.";
      return;
    }

    selectedUser = data;

    const { data: requests, error: requestError } = await db
      .from("friend_requests")
      .select("id, sender_id, receiver_id, status")
      .or(
        `and(sender_id.eq.${currentUser.id},receiver_id.eq.${data.id}),and(sender_id.eq.${data.id},receiver_id.eq.${currentUser.id})`
      );

    if (requestError) throw requestError;

    const existing = requests?.[0];

    $("searchResult").textContent =
      "الاسم: " + data.display_name +
      "\nالكود: " + data.user_code;

    if (existing?.status === "accepted") {
      $("searchResult").textContent += "\nأنتم أصدقاء بالفعل.";
    } else if (existing?.status === "pending") {
      $("searchResult").textContent +=
        existing.sender_id === currentUser.id
          ? "\nطلب الصداقة مرسل بالفعل."
          : "\nهذا المستخدم أرسل لك طلب صداقة. اذهب إلى طلبات الصداقة لقبوله.";
    } else {
      $("sendFriendRequestBtn").classList.remove("hidden");
    }
  } catch (error) {
    $("searchResult").textContent = "حدث خطأ: " + error.message;
  } finally {
    $("findUserBtn").disabled = false;
  }
};

// ==========================================
// Friend requests
// ==========================================

$("sendFriendRequestBtn").onclick = async () => {
  if (!requireLogin() || !selectedUser) return;

  $("sendFriendRequestBtn").disabled = true;

  try {
    const { error } = await db
      .from("friend_requests")
      .insert({
        sender_id: currentUser.id,
        receiver_id: selectedUser.id,
        status: "pending"
      });

    if (error) throw error;

    $("searchResult").textContent += "\nتم إرسال طلب الصداقة بنجاح!";
    $("sendFriendRequestBtn").classList.add("hidden");
  } catch (error) {
    notify("تعذر إرسال الطلب: " + error.message);
  } finally {
    $("sendFriendRequestBtn").disabled = false;
  }
};

async function loadFriends() {
  if (!currentUser) return;

  const list = $("friendsList");
  list.innerHTML = '<p class="empty">جاري تحميل الأصدقاء...</p>';

  try {
    const { data: requests, error } = await db
      .from("friend_requests")
      .select("id, sender_id, receiver_id, status")
      .or(
        `sender_id.eq.${currentUser.id},receiver_id.eq.${currentUser.id}`
      );

    if (error) throw error;

    list.innerHTML = "";

    const pending = (requests || []).filter(r =>
      r.status === "pending" && r.receiver_id === currentUser.id
    );

    const accepted = (requests || []).filter(r =>
      r.status === "accepted"
    );

    if (pending.length) {
      const heading = document.createElement("h4");
      heading.textContent = "📩 طلبات الصداقة";
      list.appendChild(heading);

      for (const request of pending) {
        const otherId = request.sender_id;
        const { data: profile } = await db
          .from("profiles")
          .select("id, display_name, user_code")
          .eq("id", otherId)
          .maybeSingle();

        if (!profile) continue;

        const item = document.createElement("div");
        item.className = "profile-card";
        const info = document.createElement("div");
        info.className = "profile-info";

        const name = document.createElement("h3");
        name.textContent = profile.display_name;

        const code = document.createElement("p");
        code.textContent = profile.user_code;

        const accept = document.createElement("button");
        accept.className = "primary-btn";
        accept.textContent = "قبول الطلب";

        accept.onclick = () => acceptFriendRequest(request, profile);

        info.append(name, code, accept);
        item.appendChild(info);
        list.appendChild(item);
      }
    }

    if (accepted.length) {
      const heading = document.createElement("h4");
      heading.textContent = "👥 أصدقائي";
      list.appendChild(heading);

      for (const request of accepted) {
        const otherId = request.sender_id === currentUser.id
          ? request.receiver_id
          : request.sender_id;

        const { data: profile, error: profileError } = await db
          .from("profiles")
          .select("id, display_name, user_code")
          .eq("id", otherId)
          .maybeSingle();

        if (profileError || !profile) continue;

        const item = document.createElement("button");
        item.className = "secondary-btn";
        item.style.textAlign = "right";
        item.style.marginBottom = "8px";
        item.textContent = "🟢 " + profile.display_name +
          " · " + profile.user_code;

        item.onclick = () => openConversation(profile);
        list.appendChild(item);
      }
    }

    if (!pending.length && !accepted.length) {
      list.innerHTML = '<p class="empty">لا توجد أصدقاء حتى الآن.</p>';
    }
  } catch (error) {
    list.innerHTML = '<p class="empty">تعذر تحميل الأصدقاء: ' +
      escapeText(error.message) + '</p>';
  }
}

async function acceptFriendRequest(request, profile) {
  try {
    const { error } = await db
      .from("friend_requests")
      .update({ status: "accepted" })
      .eq("id", request.id)
      .eq("receiver_id", currentUser.id);

    if (error) throw error;

    notify("تم قبول طلب صداقة " + profile.display_name);
    await loadFriends();
  } catch (error) {
    notify("تعذر قبول الطلب: " + error.message);
  }
}

$("refreshFriendsBtn").onclick = loadFriends;

// ==========================================
// Conversations and messages
// ==========================================

async function openConversation(user) {
  selectedUser = user;

  $("welcome").classList.add("hidden");
  $("conversation").classList.remove("hidden");

  $("friendName").textContent = user.display_name;
  $("friendCode").textContent = user.user_code;
  $("friendAvatar").textContent =
    user.display_name.charAt(0).toUpperCase();

  $("sidebar").classList.remove("open");

  if (messageTimer) clearInterval(messageTimer);

  await loadMessages();

  messageTimer = setInterval(() => {
    if (selectedUser?.id === user.id) loadMessages();
  }, 3000);
}

async function loadMessages() {
  if (!currentUser || !selectedUser) return;

  const { data, error } = await db
    .from("messages")
    .select("id, sender_id, receiver_id, content, created_at")
    .or(
      `and(sender_id.eq.${currentUser.id},receiver_id.eq.${selectedUser.id}),and(sender_id.eq.${selectedUser.id},receiver_id.eq.${currentUser.id})`
    )
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Messages error:", error.message);
    return;
  }

  const box = $("messages");
  box.innerHTML = "";

  if (!data || data.length === 0) {
    box.innerHTML = '<p class="empty">ابدأ المحادثة الآن! 👋</p>';
    return;
  }

  for (const message of data) {
    const item = document.createElement("div");
    item.style.maxWidth = "80%";
    item.style.padding = "12px 15px";
    item.style.borderRadius = "14px";
    item.style.background = message.sender_id === currentUser.id
      ? "var(--message)"
      : "var(--panel2)";
    item.style.alignSelf = message.sender_id === currentUser.id
      ? "flex-start"
      : "flex-end";

    const content = document.createElement("p");
    content.textContent = message.content;

    const time = document.createElement("small");
    time.textContent = new Date(message.created_at).toLocaleTimeString(
      language === "en" ? "en" : "ar",
      { hour: "2-digit", minute: "2-digit" }
    );
    time.style.color = "var(--muted)";

    item.append(content, time);
    box.appendChild(item);
  }

  box.scrollTop = box.scrollHeight;
}

async function sendMessage() {
  if (!requireLogin() || !selectedUser) {
    notify("افتح محادثة مع صديق أولاً.");
    return;
  }

  const input = $("messageInput");
  const content = input.value.trim();

  if (!content) return;

  $("sendMessageBtn").disabled = true;

  try {
    const { error } = await db
      .from("messages")
      .insert({
        sender_id: currentUser.id,
        receiver_id: selectedUser.id,
        content
      });

    if (error) throw error;

    input.value = "";
    await loadMessages();
  } catch (error) {
    notify("تعذر إرسال الرسالة: " + error.message);
  } finally {
    $("sendMessageBtn").disabled = false;
  }
}

$("sendMessageBtn").onclick = sendMessage;

$("messageInput").addEventListener("keydown", event => {
  if (event.key === "Enter") sendMessage();
});

// ==========================================
// Emoji picker
// ==========================================

$("emojiBtn").onclick = () => {
  $("emojiPanel").classList.toggle("hidden");
  $("gifPanel").classList.add("hidden");
};

$("emojiList").onclick = event => {
  const emoji = event.target.textContent.trim();
  if (!emoji) return;

  const input = $("messageInput");
  input.value += emoji;
  input.focus();
};

$("gifBtn").onclick = () => {
  $("gifPanel").classList.toggle("hidden");
  $("emojiPanel").classList.add("hidden");
};

// GIF search needs a GIF provider/API integration.
// No external GIF service is connected yet.
$("gifSearch").onkeydown = event => {
  if (event.key === "Enter") {
    $("gifResults").textContent =
      "البحث عن GIF يحتاج ربط خدمة صور متحركة في مرحلة لاحقة.";
  }
};

// ==========================================
// Attachments - interface preparation
// ==========================================

$("attachBtn").onclick = () => {
  if (!requireLogin()) return;
  $("imageInput").click();
};

$("imageInput").onchange = () => {
  if ($("imageInput").files.length) {
    notify("اختيار الصورة تم. رفع الصور يحتاج إعداد مساحة تخزين Supabase أولاً.");
  }
};

$("voiceMessageBtn").onclick = () => {
  notify("الرسائل الصوتية سنضيفها بعد إعداد التسجيل والتخزين.");
};

$("voiceCallBtn").onclick = () => {
  notify("الاتصال الصوتي يحتاج خدمة اتصال إضافية.");
};

$("videoCallBtn").onclick = () => {
  notify("اتصال الفيديو يحتاج خدمة اتصال إضافية.");
};

$("chatMenuBtn").onclick = () => {
  notify("المزيد من خيارات المحادثة سنضيفه لاحقاً.");
};

// ==========================================
// Settings
// ==========================================

let language = localStorage.getItem("jindo-language") || "ar";

function applySettings() {
  const theme = localStorage.getItem("jindo-theme") || "dark";

  document.body.classList.toggle("light", theme === "light");

  $("themeSelect").value = theme;
  $("languageSelect").value = language;

  document.documentElement.lang = language;
  document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
}

$("settingsBtn").onclick = () => {
  if (!requireLogin()) return;
  $("settingsName").value = currentProfile.display_name;
  openModal("settingsModal");
};

$("topSettingsBtn").onclick = () => {
  if (!requireLogin()) return;
  $("settingsName").value = currentProfile.display_name;
  openModal("settingsModal");
};

$("themeSelect").onchange = () => {
  localStorage.setItem("jindo-theme", $("themeSelect").value);
  applySettings();
};

$("languageSelect").onchange = () => {
  language = $("languageSelect").value;
  localStorage.setItem("jindo-language", language);
  applySettings();

  notify(
    language === "ar"
      ? "تم اختيار اللغة العربية. بعض النصوص ستحتاج ترجمة إضافية."
      : "English selected. Some interface text will be translated in a later update."
  );
};

$("saveNameBtn").onclick = async () => {
  if (!requireLogin()) return;

  const name = $("settingsName").value.trim();

  if (name.length < 3) {
    notify("الاسم يجب أن يكون 3 أحرف على الأقل.");
    return;
  }

  try {
    const { data, error } = await db
      .from("profiles")
      .update({ display_name: name })
      .eq("id", currentUser.id)
      .select("id, display_name, user_code, avatar_url")
      .single();

    if (error) throw error;

    currentProfile = data;
    showLoggedIn(data);

    if (selectedUser?.id === currentUser.id) {
      selectedUser.display_name = name;
    }

    notify("تم تغيير الاسم بنجاح!");
    openModal("settingsModal");
  } catch (error) {
    notify("تعذر تغيير الاسم: " + error.message);
  }
};

// Preferences currently stored on this device.
["notificationsToggle", "soundToggle", "onlineToggle", "lastSeenToggle"]
  .forEach(id => {
    const saved = localStorage.getItem("jindo-" + id);
    if (saved !== null) $(id).checked = saved === "true";

    $(id).onchange = () => {
      localStorage.setItem("jindo-" + id, $(id).checked);
    };
  });

$("settingsAvatar").onchange = () => {
  if ($("settingsAvatar").files.length) {
    notify("رفع صورة الحساب يحتاج إعداد Storage في Supabase.");
  }
};

// ==========================================
// Logout
// ==========================================

async function logout() {
  if (!db || !currentUser) return;

  const { error } = await db.auth.signOut();

  if (error) {
    notify("حدث خطأ: " + error.message);
    return;
  }

  showLoggedOut();
  closeModal("accountModal");
  closeModal("settingsModal");
}

$("logoutBtn").onclick = logout;
$("settingsLogoutBtn").onclick = logout;

// ==========================================
// Mobile menu
// ==========================================

$("menuBtn").onclick = () => {
  $("sidebar").classList.toggle("open");
};

// ==========================================
// Start
// ==========================================

applySettings();
restoreSession();

console.log("JiNDO Chat started successfully.");