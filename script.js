
// ========================================
// JiNDO Chat - Part 1
// Core, Authentication & Profiles
// ========================================

const $ = (id) => document.getElementById(id);

let currentUser = null;
let currentProfile = null;
let selectedUser = null;
let currentConversation = null;
let authMode = "register";

function notify(message) {
  console.log("JiNDO:", message);
  alert(message);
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

function showModal(id) {
  $(id)?.classList.remove("hidden");
}

function hideModal(id) {
  $(id)?.classList.add("hidden");
}

function showLoggedOut() {
  currentUser = null;
  currentProfile = null;
  selectedUser = null;
  currentConversation = null;

  $("guestAccount")?.classList.remove("hidden");
  $("myAccount")?.classList.add("hidden");
  $("welcome")?.classList.remove("hidden");
  $("conversation")?.classList.add("hidden");

  if ($("friendsList")) {
    $("friendsList").innerHTML =
      '<p class="empty">سجل الدخول لعرض أصدقائك</p>';
  }

  if ($("friendRequestsList")) {
    $("friendRequestsList").innerHTML =
      '<p class="empty">سجل الدخول لعرض الطلبات</p>';
  }
}

function showLoggedIn(profile) {
  currentProfile = profile;

  $("guestAccount")?.classList.add("hidden");
  $("myAccount")?.classList.remove("hidden");

  $("profileName2").textContent = profile.display_name;
  $("profileCode2").textContent = profile.user_code;
  $("displayMyCode").textContent = profile.user_code;

  const avatar = $("profileAvatar2");
  avatar.innerHTML = "";

  if (profile.avatar_url) {
    const image = document.createElement("img");
    image.src = profile.avatar_url;
    image.alt = "صورة الحساب";
    avatar.appendChild(image);
  } else {
    avatar.textContent = profile.display_name?.charAt(0) || "J";
  }

  const preview = $("settingsAvatarPreview");

  if (preview) {
    preview.innerHTML = "";

    if (profile.avatar_url) {
      const image = document.createElement("img");
      image.src = profile.avatar_url;
      image.alt = "صورة الحساب";
      preview.appendChild(image);
    } else {
      preview.textContent = profile.display_name?.charAt(0) || "J";
    }
  }

  $("welcome")?.classList.remove("hidden");

  hideModal("accountModal");
}

async function loadProfile(user) {
  currentUser = user;

  const { data, error } = await db
    .from("profiles")
    .select("id, display_name, user_code, avatar_url")
    .eq("id", user.id)
    .single();

  if (error) {
    console.error("Profile error:", error.message);
    notify("تعذر تحميل الحساب: " + error.message);
    return;
  }

  showLoggedIn(data);

  await loadFriends();
  await loadFriendRequests();
  await loadJindoGroups();
  await loadJindoGroupInvitations();
}
// ========================================
// JiNDO Chat - Profile Avatar Upload
// ========================================

$("avatarInput")?.addEventListener("change", event => {
  const file = event.target.files?.[0];

  if (!file) return;

  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    notify("اختار صورة بصيغة JPG أو PNG أو WEBP");
    event.target.value = "";
    return;
  }

  if (file.size > 2 * 1024 * 1024) {
    notify("حجم الصورة يجب ألا يتجاوز 2 ميجابايت");
    event.target.value = "";
    return;
  }

  const preview = $("settingsAvatarPreview");
  const imageUrl = URL.createObjectURL(file);

  preview.innerHTML = "";

  const image = document.createElement("img");
  image.src = imageUrl;
  image.alt = "معاينة صورة الحساب";

  preview.appendChild(image);
});

$("saveAvatarBtn")?.addEventListener("click", async () => {
  const { data: authData, error: authError } =
  await db.auth.getUser();

if (authError || !authData.user) {
  notify("انتهت جلسة الدخول، سجّل الدخول مرة أخرى.");
  return;
}

currentUser = authData.user;

const { data: sessionData } = await db.auth.getSession();

console.log("Session user:", sessionData.session?.user?.id);
console.log("Session exists:", !!sessionData.session);

const file = $("avatarInput")?.files?.[0];
  if (!file) {
    notify("اختار صورة أولاً");
    return;
  }

  const button = $("saveAvatarBtn");
  button.disabled = true;
  button.textContent = "جاري رفع الصورة...";

  try {
   console.log("Logged-in user:", authData.user.id);
console.log("Upload folder:", currentUser.id);

const filePath = `${authData.user.id}/${Date.now()}.${file.type.split("/")[1]}`;
    const { error: uploadError } = await db.storage
      .from("avatars")
      .upload(filePath, file, {
  upsert: false,
  contentType: file.type
});

    if (uploadError) throw uploadError;

    const { data: urlData } = db.storage
      .from("avatars")
      .getPublicUrl(filePath);

    const avatarUrl = urlData.publicUrl;

    const { error: updateError } = await db
      .from("profiles")
      .update({ avatar_url: avatarUrl })
      .eq("id", currentUser.id);

    if (updateError) throw updateError;

    currentProfile.avatar_url = avatarUrl;

    await loadProfile(currentUser);

    notify("تم حفظ صورة الحساب بنجاح 💚");

  } catch (error) {
    console.error("Avatar upload error:", error);
    notify("تعذر رفع الصورة: " + error.message);

  } finally {
    button.disabled = false;
    button.textContent = "حفظ صورة الحساب";
  }
});

function openRegister() {
  authMode = "register";

  $("authTitle").textContent = "إنشاء حساب جديد";
  $("registerFields").classList.remove("hidden");
  $("loginFields").classList.add("hidden");
  $("registerBtn").classList.remove("hidden");
  $("loginBtn").classList.add("hidden");
  $("switchAuth").textContent = "لدي حساب بالفعل؟ تسجيل الدخول";

  $("authMessage").textContent = "";
  showModal("accountModal");
}

function openLogin() {
  authMode = "login";

  $("authTitle").textContent = "تسجيل الدخول";
  $("registerFields").classList.add("hidden");
  $("loginFields").classList.remove("hidden");
  $("registerBtn").classList.add("hidden");
  $("loginBtn").classList.remove("hidden");
  $("switchAuth").textContent = "ليس لديك حساب؟ إنشاء حساب";

  $("authMessage").textContent = "";
  showModal("accountModal");
}

function showAuthMessage(message, color = "#ef4444") {
  $("authMessage").textContent = message;
  $("authMessage").style.color = color;
}

async function register() {
  const name = $("regName").value.trim();
  const email = $("regEmail").value.trim();
  const password = $("regPassword").value;

  if (!name || !email || !password) {
    showAuthMessage("من فضلك أكمل جميع البيانات.");
    return;
  }

  if (password.length < 6) {
    showAuthMessage("كلمة المرور يجب أن تكون 6 أحرف على الأقل.");
    return;
  }

  $("registerBtn").disabled = true;

  try {
    const { data, error } = await db.auth.signUp({
      email,
      password,
      options: {
        data: {
          display_name: name
        }
      }
    });

    if (error) throw error;

    if (data.session && data.user) {
      await loadProfile(data.user);
      notify("تم إنشاء الحساب بنجاح!");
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
}

async function login() {
  const email = $("loginEmail").value.trim();
  const password = $("loginPassword").value;

  if (!email || !password) {
    showAuthMessage("اكتب البريد الإلكتروني وكلمة المرور.");
    return;
  }

  $("loginBtn").disabled = true;

  try {
    const { data, error } = await db.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;

    await loadProfile(data.user);
    notify("تم تسجيل الدخول بنجاح!");
  } catch (error) {
    showAuthMessage("خطأ: " + error.message);
  } finally {
    $("loginBtn").disabled = false;
  }
}

async function logout() {
  const { error } = await db.auth.signOut();

  if (error) {
    notify(error.message);
    return;
  }

  showLoggedOut();
  hideModal("settingsModal");
}

// ========================================
// Authentication Events
// ========================================

$("accountBtn").onclick = openRegister;
$("welcomeAccount").onclick = openRegister;

$("registerBtn").onclick = register;
$("loginBtn").onclick = login;

$("switchAuth").onclick = () => {
  if (authMode === "register") {
    openLogin();
  } else {
    openRegister();
  }
};

$("logoutBtn").onclick = logout;
$("settingsLogoutBtn").onclick = logout;

async function initializeApp() {
  if (!window.db) {
    notify("إعدادات Supabase غير مكتملة.");
    return;
  }

  const { data, error } = await db.auth.getSession();

  if (error) {
    console.error("Session error:", error.message);
    notify("تعذر استعادة الجلسة: " + error.message);
    return;
  }

  if (data.session?.user) {
    await loadProfile(data.session.user);
  } else {
    showLoggedOut();
  }

  db.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT" || !session?.user) {
      showLoggedOut();
      return;
    }

    if (
      event === "SIGNED_IN" &&
      currentUser?.id !== session.user.id
    ) {
      setTimeout(() => {
        loadProfile(session.user);
        hideModal("accountModal");
      }, 0);
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initializeApp();
});

// ========================================
// JiNDO Chat - Part 2
// Friends & Friend Requests
// ========================================

async function copyUserCode() {
  if (!currentProfile?.user_code) {
    notify("سجل الدخول أولاً.");
    return;
  }

  try {
    await navigator.clipboard.writeText(currentProfile.user_code);
    notify("تم نسخ كودك: " + currentProfile.user_code);
  } catch {
    notify("تعذر النسخ من المتصفح.");
  }
}

$("copyMyCode").onclick = copyUserCode;
$("copyCode").onclick = copyUserCode;
$("myCodeBtn").onclick = () => showModal("codeModal");
$("copyMyCodeModal").onclick = copyUserCode;

$("searchBtn").onclick = () => {
  $("searchCode").value = "";
  $("searchResult").textContent = "";
  $("sendFriendRequestBtn").classList.add("hidden");
  showModal("searchModal");
};

async function findUser() {
  const code = $("searchCode").value.trim().toUpperCase();

  if (!currentUser) {
    notify("سجل الدخول أولاً.");
    return;
  }

  if (!/^JND-\d{6}$/.test(code)) {
    $("searchResult").textContent = "اكتب كوداً صحيحاً مثل JND-123456";
    return;
  }

  $("findUserBtn").disabled = true;

  try {
    const { data, error } = await db
      .from("profiles")
      .select("id, display_name, user_code")
      .eq("user_code", code)
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      selectedUser = null;
      $("searchResult").textContent = "لم يتم العثور على هذا المستخدم.";
      $("sendFriendRequestBtn").classList.add("hidden");
      return;
    }

    if (data.id === currentUser.id) {
      selectedUser = null;
      $("searchResult").textContent = "هذا كود حسابك أنت!";
      $("sendFriendRequestBtn").classList.add("hidden");
      return;
    }

    selectedUser = data;
    $("searchResult").textContent =
      "تم العثور على: " + data.display_name + " (" + data.user_code + ")";

    const { data: existing } = await db
      .from("friend_requests")
      .select("id, status")
      .or(
        `and(sender_id.eq.${currentUser.id},receiver_id.eq.${data.id}),and(sender_id.eq.${data.id},receiver_id.eq.${currentUser.id})`
      );

    const accepted = existing?.some(item => item.status === "accepted");

    if (accepted) {
      $("searchResult").textContent += " — أنتما صديقان بالفعل.";
      $("sendFriendRequestBtn").classList.add("hidden");
    } else {
      $("sendFriendRequestBtn").classList.remove("hidden");
      $("sendFriendRequestBtn").textContent = existing?.length
        ? "تم إرسال طلب سابق"
        : "➕ إرسال طلب صداقة";
      $("sendFriendRequestBtn").disabled = Boolean(existing?.length);
    }
  } catch (error) {
    $("searchResult").textContent = "حدث خطأ: " + error.message;
  } finally {
    $("findUserBtn").disabled = false;
  }
}

async function sendFriendRequest() {
  if (!currentUser || !selectedUser) return;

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

    notify("تم إرسال طلب الصداقة!");
    hideModal("searchModal");
  } catch (error) {
    notify("تعذر إرسال الطلب: " + error.message);
  } finally {
    $("sendFriendRequestBtn").disabled = false;
  }
}


async function loadFriends() {
  if (!currentUser) return;

  const list = $("friendsList");
  list.innerHTML = '<p class="empty">جاري تحميل الأصدقاء...</p>';

  try {
    const { data: requests, error } = await db
      .from("friend_requests")
      .select("sender_id, receiver_id")
      .eq("status", "accepted")
      .or(
        `sender_id.eq.${currentUser.id},receiver_id.eq.${currentUser.id}`
      );

    if (error) throw error;

    const friendIds = (requests || []).map(request =>
      request.sender_id === currentUser.id
        ? request.receiver_id
        : request.sender_id
    );

    if (!friendIds.length) {
      list.innerHTML = '<p class="empty">لا يوجد أصدقاء حتى الآن.</p>';
      return;
    }

    const { data: profiles, error: profileError } = await db
      .from("profiles")
      .select("id, display_name, user_code, avatar_url")
      .in("id", friendIds);

    if (profileError) throw profileError;

    list.innerHTML = "";

    profiles.forEach(friend => {
      const button = document.createElement("button");
      button.className = "friend-item";
      button.type = "button";

      const avatar = document.createElement("span");
      avatar.className = "avatar";

      if (friend.avatar_url) {
        const image = document.createElement("img");
        image.src = friend.avatar_url;
        image.alt = "صورة " + friend.display_name;
        image.loading = "lazy";
        avatar.appendChild(image);
      } else {
        avatar.textContent =
          friend.display_name?.charAt(0) || "J";
      }

      const details = document.createElement("span");
      details.className = "friend-details";

      const name = document.createElement("strong");
      name.textContent = friend.display_name;

      const code = document.createElement("small");
      code.textContent = friend.user_code;

      details.append(name, code);
      button.append(avatar, details);

      button.onclick = () => openConversation(friend);
      list.appendChild(button);
    });

  } catch (error) {
    list.innerHTML = '<p class="empty">تعذر تحميل الأصدقاء.</p>';
    console.error("Friends error:", error.message);
  }
}


async function loadFriendRequests() {
  if (!currentUser) return;

  const list = $("friendRequestsList");
  list.innerHTML = '<p class="empty">جاري تحميل الطلبات...</p>';

  try {
    const { data, error } = await db
      .from("friend_requests")
      .select("id, sender_id, created_at")
      .eq("receiver_id", currentUser.id)
      .eq("status", "pending");

    if (error) throw error;

    if (!data?.length) {
      list.innerHTML = '<p class="empty">لا توجد طلبات جديدة.</p>';
      return;
    }

    const senderIds = data.map(request => request.sender_id);

    const { data: profiles, error: profileError } = await db
      .from("profiles")
      .select("id, display_name, user_code")
      .in("id", senderIds);

    if (profileError) throw profileError;

    list.innerHTML = "";

    data.forEach(request => {
      const sender = profiles.find(p => p.id === request.sender_id);
      if (!sender) return;

      const item = document.createElement("div");
      item.className = "request-item";

      const name = document.createElement("strong");
      name.textContent = sender.display_name;

      const accept = document.createElement("button");
      accept.className = "primary-btn";
      accept.textContent = "قبول";
      accept.onclick = () => respondToFriendRequest(request.id, "accepted");

      const reject = document.createElement("button");
      reject.className = "danger-btn";
      reject.textContent = "رفض";
      reject.onclick = () => respondToFriendRequest(request.id, "rejected");

      item.append(name, accept, reject);
      list.appendChild(item);
    });
  } catch (error) {
    list.innerHTML = '<p class="empty">تعذر تحميل الطلبات.</p>';
    console.error("Requests error:", error.message);
  }
}

async function respondToFriendRequest(requestId, status) {
  try {
    const { error } = await db
      .from("friend_requests")
      .update({ status })
      .eq("id", requestId)
      .eq("receiver_id", currentUser.id);

    if (error) throw error;

    notify(status === "accepted" ? "تم قبول طلب الصداقة!" : "تم رفض الطلب.");

    await loadFriendRequests();
    await loadFriends();
  } catch (error) {
    notify("حدث خطأ: " + error.message);
  }
}

async function refreshFriends() {
  await loadFriends();
  await loadFriendRequests();
}

$("findUserBtn").onclick = findUser;
$("sendFriendRequestBtn").onclick = sendFriendRequest;
$("refreshFriendsBtn").onclick = loadFriends;
$("refreshRequestsBtn").onclick = loadFriendRequests;

// ========================================
// JiNDO Chat - Part 3
// Conversations, Messages & Emojis
// ========================================

let messagesSubscription = null;

async function openConversation(friend) {
  $("addGroupMemberBtn")?.classList.add("hidden");
  if (!currentUser || !friend) return;

  selectedUser = friend;
  currentConversation = friend.id;

  $("welcome").classList.add("hidden");
  $("conversation").classList.remove("hidden");

  $("friendName").textContent = friend.display_name;
  $("friendCode").textContent = friend.user_code;
  const friendAvatar = $("friendAvatar");
friendAvatar.innerHTML = "";

if (friend.avatar_url) {
  const image = document.createElement("img");
  image.src = friend.avatar_url;
  image.alt = "صورة " + friend.display_name;
  friendAvatar.appendChild(image);
} else {
  friendAvatar.textContent =
    friend.display_name?.charAt(0) || "J";
}
  await loadMessages();

  if (messagesSubscription) {
    await db.removeChannel(messagesSubscription);
  }

  messagesSubscription = db
    .channel("jindo-messages-" + currentUser.id)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "messages"
      },
      payload => {
        const message = payload.new;

        if (
          message.sender_id === selectedUser?.id ||
          message.receiver_id === selectedUser?.id
        ) {
          loadMessages();
        }
      }
    )
    .subscribe();
}

function closeConversation() {
  selectedUser = null;
  currentConversation = null;

  $("conversation").classList.add("hidden");
  $("welcome").classList.remove("hidden");
}

async function loadMessages() {
  if (!currentUser || !selectedUser) return;

  const messagesBox = $("messages");

  try {
    const { data, error } = await db
      .from("messages")
      .select("*")
      .or(
        `and(sender_id.eq.${currentUser.id},receiver_id.eq.${selectedUser.id}),and(sender_id.eq.${selectedUser.id},receiver_id.eq.${currentUser.id})`
      )
      .order("created_at", { ascending: true });

    if (error) throw error;

    messagesBox.innerHTML = "";

    if (!data?.length) {
      messagesBox.innerHTML =
        '<p class="empty">ابدأ المحادثة الآن! 👋</p>';
      return;
    }

    data.forEach(message => {
      const item = document.createElement("div");

      item.className = message.sender_id === currentUser.id
        ? "message sent"
        : "message received";

      const content = String(message.content || "");

      if (content.startsWith("[IMAGE]")) {
        const url = content.slice(7);
        const image = document.createElement("img");
        image.src = url;
        image.alt = "صورة مرسلة";
        image.loading = "lazy";
        item.appendChild(image);
      } else if (content.startsWith("[GIF]")) {
        const url = content.slice(5);
        const image = document.createElement("img");
        image.src = url;
        image.alt = "GIF";
        image.loading = "lazy";
        item.appendChild(image);
      } else if (content.startsWith("[AUDIO]")) {
        const url = content.slice(7);
        const audio = document.createElement("audio");
        audio.src = url;
        audio.controls = true;
        item.appendChild(audio);
      } else {
        const text = document.createElement("div");
        text.textContent = content;
        item.appendChild(text);
      }

      const time = document.createElement("small");
      time.textContent = new Date(message.created_at)
        .toLocaleTimeString("ar-EG", {
          hour: "2-digit",
          minute: "2-digit"
        });

      item.appendChild(time);
      messagesBox.appendChild(item);
    });

    messagesBox.scrollTop = messagesBox.scrollHeight;
  } catch (error) {
    console.error("Messages error:", error.message);
    messagesBox.innerHTML =
      '<p class="empty">تعذر تحميل الرسائل.</p>';
  }
}

// ========================================
// JiNDO Chat - Send Messages
// Individual + Group Messages
// ========================================

async function sendMessage() {
  if (!currentUser) {
    notify("سجّل الدخول أولاً.");
    return;
  }

  const content = $("messageInput").value.trim();

  if (!content) return;

  if (!selectedUser && !selectedJindoGroup) {
    notify("افتح محادثة أو مجموعة أولاً.");
    return;
  }

  $("sendMessageBtn").disabled = true;

  try {
    let error;

    if (selectedJindoGroup) {
      const result = await db
        .from("group_messages")
        .insert({
          group_id: selectedJindoGroup.id,
          sender_id: currentUser.id,
          content
        });

      error = result.error;

      if (!error) {
        await loadGroupMessages();
      }

    } else {
      const result = await db
        .from("messages")
        .insert({
          sender_id: currentUser.id,
          receiver_id: selectedUser.id,
          content
        });

      error = result.error;

      if (!error) {
        await loadMessages();
      }
    }

    if (error) throw error;

    $("messageInput").value = "";

  } catch (error) {
    console.error("Send message error:", error);
    notify("تعذر إرسال الرسالة: " + error.message);

  } finally {
    $("sendMessageBtn").disabled = false;
  }
}

// Emoji picker
const jindoEmojiGroups = {
  "الكل": "😀 😃 😄 😁 😆 😅 😂 🤣 😊 😇 🙂 🙃 😉 😍 🥰 😘 😋 😎 🤩 🥳 😏 😭 😢 😡 🤬 🤔 🤯 😴 🤗 🤫 🥱 😱 🤒 🤧 😇 👻 💀 🤖 👽",
  "الوجوه": "😀 😃 😄 😁 😆 😅 😂 🤣 😊 😇 🙂 🙃 😉 😍 🥰 😘 😋 😎 🤩 🥳 😏 😭 😢 😡 🤬 🤔 🤯 😴 🤗 🤫 🥱 😱 🤒 🤧",
  "الحيوانات": "🐶 🐱 🐭 🐹 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🐔 🐧 🐦 🦆 🦅 🦉 🦇 🐺 🐗 🐴 🦄 🐝 🦋 🐌 🐞 🐢 🐍 🦎 🐙 🦀 🐬 🐳 🦈 🐊 🐘 🦒 🦓 🦍 🐪 🐫",
  "الطعام": "🍏 🍎 🍐 🍊 🍋 🍌 🍉 🍇 🍓 🫐 🍒 🍑 🥭 🍍 🥥 🥝 🍅 🥑 🍆 🥦 🥕 🌽 🌶️ 🥒 🥬 🥔 🍞 🥐 🥨 🧀 🍕 🍔 🍟 🌭 🍿 🥓 🍗 🍖 🌮 🌯 🥪 🍜 🍝 🍣 🍱 🍰 🎂 🍩 🍪 🍫 🍭 ☕ 🧃",
  "الألعاب": "🎮 🕹️ 🎯 🎲 ♟️ 🧩 🎰 🏆 🥇 🥈 🥉 🏅 🎖️ ⚽ 🏀 🏈 ⚾ 🎾 🏐 🏉 🎱 🏓 🏸 🥊 🥋 🛹 🎿 🏹",
  "الطبيعة": "🌍 🌎 🌏 🌙 ☀️ ⭐ 🌟 ✨ ⚡ 🔥 🌈 ☁️ ⛈️ 🌧️ ❄️ ☃️ 🌊 🌸 🌹 🌺 🌻 🌼 🌷 🍀 🌳 🌴 🌵 🍁 🍂",
  "القلوب": "❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 ❤️‍🔥 💕 💞 💓 💗 💖 💘 💝 💟 ❣️",
  "الرموز": "💯 🔥 ✨ 🎉 🎊 🎈 🎁 💎 👑 🚀 💻 📱 📷 🎵 🎶 💡 🔔 ❤️‍🔥 ✔️ ❌ ⚠️ ⛔ 🚫 ♻️ 🔒 🔓"
};

let jindoActiveEmojiGroup = "الكل";

function buildEmojiPicker() {
  const list = $("emojiList");
  const categories = $("emojiCategories");
  const search = $("emojiSearch");

  if (!list || !categories || !search) return;

  function renderCategories() {
    categories.innerHTML = "";

    Object.keys(jindoEmojiGroups).forEach(group => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = group;
      button.className =
        group === jindoActiveEmojiGroup ? "active" : "";

      button.onclick = () => {
        jindoActiveEmojiGroup = group;
        search.value = "";
        renderCategories();
        renderEmojis();
      };

      categories.appendChild(button);
    });
  }

  function renderEmojis() {
    list.innerHTML = "";

    const query = search.value.trim().toLowerCase();

    let groups = Object.entries(jindoEmojiGroups);

    if (jindoActiveEmojiGroup !== "الكل" && !query) {
      groups = groups.filter(([name]) =>
        name === jindoActiveEmojiGroup
      );
    }

    groups.forEach(([name, emojis]) => {
      if (query && !name.toLowerCase().includes(query)) return;

      emojis.split(" ").filter(Boolean).forEach(emoji => {
        if (query && !emoji.includes(query)) return;

        const button = document.createElement("button");
        button.type = "button";
        button.textContent = emoji;
        button.title = emoji;

        button.onclick = () => {
          const input = $("messageInput");
          input.value += emoji;
          input.focus();
        };

        list.appendChild(button);
      });
    });
  }

  search.oninput = renderEmojis;

  renderCategories();
  renderEmojis();
}

$("sendMessageBtn").onclick = sendMessage;

$("messageInput").addEventListener("keydown", event => {
  if (event.key === "Enter") {
    sendMessage();
  }
});

$("emojiBtn").onclick = () => {
  $("gifPanel").classList.add("hidden");
  $("emojiPanel").classList.toggle("hidden");
};

$("gifBtn").onclick = () => {
  $("emojiPanel").classList.add("hidden");
  $("gifPanel").classList.toggle("hidden");
};

$("backBtn").onclick = closeConversation;

$("chatMenuBtn").onclick = async () => {
  await loadMessages();
};

buildEmojiPicker();

// ========================================
// JiNDO Chat - Part 4
// Image Upload & Voice Messages
// ========================================

let jindoRecorder = null;
let jindoAudioChunks = [];
let jindoRecording = false;

async function uploadChatFile(file, type) {
  if (!currentUser || !selectedUser) {
    throw new Error("افتح محادثة أولاً.");
  }

  if (!file) throw new Error("لم يتم اختيار ملف.");

  const maxSize = type === "image" ? 5 * 1024 * 1024 : 10 * 1024 * 1024;

  if (file.size > maxSize) {
    throw new Error("حجم الملف أكبر من الحد المسموح.");
  }

  const extension = file.name?.split(".").pop() || "webm";
  const filePath =
    currentUser.id + "/" + Date.now() + "-" +
    crypto.randomUUID() + "." + extension;

  const { error: uploadError } = await db.storage
    .from("chat-files")
    .upload(filePath, file, {
      cacheControl: "3600",
      upsert: false
    });

  if (uploadError) throw uploadError;

  const { data } = db.storage
    .from("chat-files")
    .getPublicUrl(filePath);

  return data.publicUrl;
}

async function sendMediaMessage(content) {
  if (!currentUser || !selectedUser) {
    throw new Error("افتح محادثة أولاً.");
  }

  const { error } = await db
    .from("messages")
    .insert({
      sender_id: currentUser.id,
      receiver_id: selectedUser.id,
      content
    });

  if (error) throw error;

  await loadMessages();
}

$("attachBtn").onclick = () => {
  if (!selectedUser) {
    notify("افتح محادثة أولاً.");
    return;
  }

  $("imageInput").click();
};

$("imageInput").onchange = async event => {
  const file = event.target.files[0];

  if (!file) return;

  if (!file.type.startsWith("image/")) {
    notify("اختر صورة فقط.");
    event.target.value = "";
    return;
  }

  try {
    $("attachBtn").disabled = true;

    const url = await uploadChatFile(file, "image");
    await sendMediaMessage("[IMAGE]" + url);

    notify("تم إرسال الصورة بنجاح!");
  } catch (error) {
    notify("تعذر إرسال الصورة: " + error.message);
  } finally {
    $("attachBtn").disabled = false;
    event.target.value = "";
  }
};

// Voice messages
async function startVoiceRecording() {
  if (!selectedUser) {
    notify("افتح محادثة أولاً.");
    return;
  }

  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    notify("تسجيل الصوت غير مدعوم في هذا المتصفح.");
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true
    });

    jindoAudioChunks = [];
    jindoRecorder = new MediaRecorder(stream);

    jindoRecorder.ondataavailable = event => {
      if (event.data.size > 0) {
        jindoAudioChunks.push(event.data);
      }
    };

    jindoRecorder.onstop = async () => {
      try {
        const audioBlob = new Blob(jindoAudioChunks, {
          type: jindoRecorder.mimeType || "audio/webm"
        });

        if (audioBlob.size === 0) return;

        const audioFile = new File(
          [audioBlob],
          "voice-" + Date.now() + ".webm",
          { type: audioBlob.type }
        );

        const url = await uploadChatFile(audioFile, "audio");
        await sendMediaMessage("[AUDIO]" + url);

        notify("تم إرسال الرسالة الصوتية!");
      } catch (error) {
        notify("تعذر إرسال الصوت: " + error.message);
      } finally {
        stream.getTracks().forEach(track => track.stop());
      }
    };

    jindoRecorder.start();
    jindoRecording = true;
    $("voiceMessageBtn").textContent = "⏹️";
    notify("بدأ التسجيل. اضغط مرة أخرى للإرسال.");
  } catch (error) {
    notify("تعذر تشغيل الميكروفون: " + error.message);
  }
}

function stopVoiceRecording() {
  if (!jindoRecorder || jindoRecorder.state === "inactive") return;

  jindoRecorder.stop();
  jindoRecording = false;
  $("voiceMessageBtn").textContent = "🎤";
}

$("voiceMessageBtn").onclick = () => {
  if (jindoRecording) {
    stopVoiceRecording();
  } else {
    startVoiceRecording();
  }
};

// ========================================
// JiNDO Chat - Part 5
// Settings, Theme & Language
// ========================================

function openSettings() {
  if (currentProfile) {
    $("settingsName").value = currentProfile.display_name || "";
  }

  $("languageSelect").value =
    localStorage.getItem("jindo-language") || "ar";

  $("notificationsToggle").checked =
    localStorage.getItem("jindo-notifications") !== "false";

  $("soundToggle").checked =
    localStorage.getItem("jindo-sound") !== "false";

  $("onlineStatusToggle").checked =
    localStorage.getItem("jindo-online") !== "false";

  $("lastSeenToggle").checked =
    localStorage.getItem("jindo-lastseen") !== "false";

  showModal("settingsModal");
}

async function saveDisplayName() {
  if (!currentUser) {
    notify("سجل الدخول أولاً.");
    return;
  }

  const newName = $("settingsName").value.trim();

  if (newName.length < 2 || newName.length > 30) {
    notify("الاسم يجب أن يكون بين حرفين و30 حرفاً.");
    return;
  }

  $("saveNameBtn").disabled = true;

  try {
    const { data, error } = await db
      .from("profiles")
      .update({ display_name: newName })
      .eq("id", currentUser.id)
      .select("id, display_name, user_code, avatar_url")
      .single();

    if (error) throw error;

    currentProfile = data;
    showLoggedIn(data);

    if (selectedUser?.id === currentUser.id) {
      $("friendName").textContent = newName;
    }

    notify("تم تغيير الاسم بنجاح!");
  } catch (error) {
    notify("تعذر تغيير الاسم: " + error.message);
  } finally {
    $("saveNameBtn").disabled = false;
  }
}

function setTheme(theme) {
  document.body.classList.toggle("light-theme", theme === "light");
  localStorage.setItem("jindo-theme", theme);
}

function loadSavedTheme() {
  const theme = localStorage.getItem("jindo-theme") || "dark";
  setTheme(theme);
}

function setLanguage(language) {
  localStorage.setItem("jindo-language", language);

  document.documentElement.lang = language;
  document.documentElement.dir = language === "ar" ? "rtl" : "ltr";

  if (language === "ar") {
    document.querySelector(".welcome-screen h1").textContent =
      "مرحباً بك في JiNDO Chat";
    document.querySelector(".welcome-screen p").textContent =
      "تواصل مع أصدقائك باستخدام كودك الخاص.";
  } else {
    document.querySelector(".welcome-screen h1").textContent =
      "Welcome to JiNDO Chat";
    document.querySelector(".welcome-screen p").textContent =
      "Connect with your friends using your unique code.";
  }
}

function loadSavedLanguage() {
  const language = localStorage.getItem("jindo-language") || "ar";

  $("languageSelect").value = language;
  setLanguage(language);
}

$("settingsBtn")?.addEventListener("click", openSettings);
$("mobileSettingsBtn").onclick = openSettings;

$("saveNameBtn").onclick = saveDisplayName;

$("darkThemeBtn").onclick = () => setTheme("dark");
$("lightThemeBtn").onclick = () => setTheme("light");

$("languageSelect").onchange = event => {
  setLanguage(event.target.value);
};

$("notificationsToggle").onchange = event => {
  localStorage.setItem("jindo-notifications", event.target.checked);
};

$("soundToggle").onchange = event => {
  localStorage.setItem("jindo-sound", event.target.checked);
};

$("onlineStatusToggle").onchange = event => {
  localStorage.setItem("jindo-online", event.target.checked);
};

$("lastSeenToggle").onchange = event => {
  localStorage.setItem("jindo-lastseen", event.target.checked);
};

document.querySelectorAll("[data-close]").forEach(button => {
  button.addEventListener("click", () => {
    hideModal(button.dataset.close);
  });
});

loadSavedTheme();
loadSavedLanguage();

// ========================================
// JiNDO Chat - Part 6
// Sidebar, Navigation & Interface
// ========================================

// فتح وإغلاق القائمة الجانبية
$("menuBtn").onclick = () => {
  $("sidebar").classList.toggle("open");
};

$("backBtn").onclick = closeConversation;

// إغلاق القائمة عند اختيار صديق
const openConversationWithSidebar = openConversation;

openConversation = async function(friend) {
  await originalOpenConversation(friend);
  $("sidebar").classList.remove("open");
};

// تحديث البيانات
$("refreshFriendsBtn").onclick = refreshFriends;
$("refreshRequestsBtn").onclick = refreshFriends;

// البحث عن GIF
$("gifSearch").addEventListener("keydown", event => {
  if (event.key === "Enter") {
    searchJindoGifs();
  }
});

async function searchJindoGifs() {
  const query = $("gifSearch").value.trim();
  const results = $("gifResults");

  if (!query) {
    results.textContent = "اكتب كلمة للبحث عن GIF.";
    return;
  }

  results.textContent =
    "البحث عن GIF يحتاج ربط خدمة GIF بمفتاح API. سنضيفه بعد تجهيز باقي الملفات.";
}

// إغلاق النوافذ عند الضغط خارجها
document.querySelectorAll(".modal").forEach(modal => {
  modal.addEventListener("click", event => {
    if (event.target === modal) {
      modal.classList.add("hidden");
    }
  });
});

// إغلاق نافذة الإيموجي وGIF عند فتح محادثة
const previousBuildEmojiPicker = buildEmojiPicker;
previousBuildEmojiPicker();

// منع إرسال رسالة فارغة
$("messageInput").addEventListener("input", () => {
  $("sendMessageBtn").disabled =
    $("messageInput").value.trim().length === 0;
});

// إخفاء زر الرجوع على الشاشات الكبيرة
function updateMobileLayout() {
  if (window.innerWidth > 800) {
    $("sidebar").classList.remove("open");
  }
}

window.addEventListener("resize", updateMobileLayout);

console.log("JiNDO Chat: Interface ready.");

// ========================================
// JiNDO Chat - 20 Themes System
// ========================================

const jindoThemes = [
  {id:"emerald",name:"زمردي",bg:"#071f19",sent:"#087f5b",received:"#174b3c"},
  {id:"ocean",name:"المحيط",bg:"#071b33",sent:"#1264a3",received:"#183b60"},
  {id:"sunset",name:"الغروب",bg:"#321b28",sent:"#c34d65",received:"#663346"},
  {id:"purple",name:"بنفسجي",bg:"#211638",sent:"#7846b8",received:"#40305f"},
  {id:"rose",name:"وردي",bg:"#351b2a",sent:"#bd477e",received:"#69334f"},
  {id:"gold",name:"ذهبي",bg:"#302511",sent:"#a97918",received:"#59451f"},
  {id:"ice",name:"جليدي",bg:"#122b35",sent:"#238ca6",received:"#315360"},
  {id:"fire",name:"ناري",bg:"#351713",sent:"#c34427",received:"#713326"},
  {id:"forest",name:"الغابة",bg:"#15251a",sent:"#477d3d",received:"#354b32"},
  {id:"midnight",name:"منتصف الليل",bg:"#10121d",sent:"#444c85",received:"#292d49"},
  {id:"neon",name:"نيون",bg:"#111526",sent:"#00a8a8",received:"#39305e"},
  {id:"lavender",name:"لافندر",bg:"#292238",sent:"#8564bd",received:"#514568"},
  {id:"coffee",name:"قهوة",bg:"#2b201b",sent:"#966348",received:"#594237"},
  {id:"sky",name:"سماء",bg:"#172b42",sent:"#468bc5",received:"#344d68"},
  {id:"cherry",name:"كرز",bg:"#321522",sent:"#b52e50",received:"#652c40"},
  {id:"mint",name:"نعناع",bg:"#102c28",sent:"#269b83",received:"#315a50"},
  {id:"silver",name:"فضي",bg:"#252b33",sent:"#667b91",received:"#414c59"},
  {id:"orange",name:"برتقالي",bg:"#302016",sent:"#d36c24",received:"#71452a"},
  {id:"cyber",name:"سايبر",bg:"#15152b",sent:"#7546d9",received:"#37375e"},
  {id:"monochrome",name:"أبيض وأسود",bg:"#171717",sent:"#444444",received:"#303030"}
];

let selectedJindoTheme = "emerald";

function renderJindoThemes() {
  const grid = $("chatThemeGrid");
  if (!grid) return;

  grid.innerHTML = "";

  jindoThemes.forEach(theme => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chat-theme-option";
    button.dataset.theme = theme.id;

    button.style.background =
      `linear-gradient(135deg, ${theme.sent}, ${theme.received})`;

    button.innerHTML =
      `<span>${theme.name}</span><small>معاينة JiNDO Chat</small>`;

    button.onclick = () => {
      selectedJindoTheme = theme.id;
      applyJindoTheme(theme.id);
      renderJindoThemes();
    };

    if (selectedJindoTheme === theme.id) {
      button.classList.add("selected");
    }

    grid.appendChild(button);
  });
}

function applyJindoTheme(themeId) {
  const theme = jindoThemes.find(item => item.id === themeId);
  if (!theme) return;

  const conversation = $("conversation");
  if (!conversation) return;

  conversation.style.setProperty("--chat-bg", theme.bg);
  conversation.style.setProperty("--sent-bg", theme.sent);
  conversation.style.setProperty("--received-bg", theme.received);
}

function saveJindoTheme() {
  const friendId = selectedUser?.id || "default";
  localStorage.setItem("jindo-theme-" + friendId, selectedJindoTheme);
  notify("تم حفظ سمة المحادثة!");
}

function loadJindoTheme() {
  const friendId = selectedUser?.id || "default";
  const savedTheme =
    localStorage.getItem("jindo-theme-" + friendId) || "emerald";

  selectedJindoTheme = savedTheme;
  applyJindoTheme(savedTheme);
}

$("chatMenuBtn").onclick = () => {
  selectedJindoTheme =
    localStorage.getItem("jindo-theme-" + (selectedUser?.id || "default"))
    || "emerald";

  renderJindoThemes();

  $("bubbleStyle").value =
    localStorage.getItem("jindo-bubble-style") || "rounded";

  $("chatFontSize").value =
    localStorage.getItem("jindo-chat-font-size") || "15";

  $("chatBackground").value =
    localStorage.getItem("jindo-chat-background") || "plain";

  showModal("chatSettingsModal");
};

$("saveChatSettings").onclick = () => {
  saveJindoTheme();

  const conversation = $("conversation");

  conversation.classList.remove(
    "chat-bubble-classic",
    "chat-bubble-sharp",
    "chat-bubble-cloud"
  );

  const bubble = $("bubbleStyle").value;

  if (bubble !== "rounded") {
    conversation.classList.add("chat-bubble-" + bubble);
  }

  conversation.style.setProperty(
    "--chat-font-size",
    $("chatFontSize").value + "px"
  );

  conversation.classList.remove(
    "chat-bg-dots",
    "chat-bg-grid",
    "chat-bg-gradient",
    "chat-bg-stars"
  );

  const background = $("chatBackground").value;

  if (background !== "plain") {
    conversation.classList.add("chat-bg-" + background);
  }

  localStorage.setItem("jindo-bubble-style", bubble);
  localStorage.setItem("jindo-chat-font-size", $("chatFontSize").value);
  localStorage.setItem("jindo-chat-background", background);

  hideModal("chatSettingsModal");
};

renderJindoThemes();
// إصلاح تحديث الأصدقاء وطلبات الصداقة
async function refreshFriends() {
  if (!currentUser) {
    notify("سجل الدخول أولاً.");
    return;
  }

  await loadFriends();
  await loadFriendRequests();

  notify("تم تحديث الأصدقاء والطلبات.");
}
// تحميل إعدادات المحادثة عند فتحها
const originalOpenConversation = openConversation;

openConversation = async function(friend) {
  const result = await openConversationWithSidebar(friend);

  setTimeout(() => {
    loadJindoTheme();

    const conversation = $("conversation");

    if (!conversation) return;

    const bubble = localStorage.getItem("jindo-bubble-style") || "rounded";

    conversation.classList.remove(
      "chat-bubble-classic",
      "chat-bubble-sharp",
      "chat-bubble-cloud"
    );

    if (bubble !== "rounded") {
      conversation.classList.add("chat-bubble-" + bubble);
    }

    conversation.style.setProperty(
      "--chat-font-size",
      (localStorage.getItem("jindo-chat-font-size") || "15") + "px"
    );

    const background =
      localStorage.getItem("jindo-chat-background") || "plain";

    conversation.classList.remove(
      "chat-bg-dots",
      "chat-bg-grid",
      "chat-bg-gradient",
      "chat-bg-stars"
    );

    if (background !== "plain") {
      conversation.classList.add("chat-bg-" + background);
    }
  }, 200);

  return result;
};

// ========================================
// JiNDO Chat - Real-time Call Signaling
// ========================================

let jindoCallChannel = null;

async function startJindoCallListener() {
  if (!currentUser) return;

  if (jindoCallChannel) {
    await db.removeChannel(jindoCallChannel);
    jindoCallChannel = null;
  }

  jindoCallChannel = db
    .channel("jindo-calls-" + currentUser.id)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "call_signals"
      },
      payload => {
        const signal = payload.new;

        if (
          signal.sender_id === currentUser?.id ||
          signal.receiver_id === currentUser?.id
        ) {
          handleJindoCallSignal(signal);
        }
      }
    )
    .subscribe(status => {
      console.log("JiNDO Call connection:", status);
    });
}

// تشغيل استقبال المكالمات بعد تحميل الحساب
const jindoOriginalLoadProfile = loadProfile;

loadProfile = async function(user) {
  await jindoOriginalLoadProfile(user);
  await startJindoCallListener();
};

 // ========================================
 // JiNDO Chat - WebRTC Call Engine
 // ========================================

let jindoCurrentCall = null;
let jindoLocalStream = null;
let jindoPeer = null;

function createJindoCallId() {
  return crypto.randomUUID();
}

async function sendJindoSignal(type, data = {}) {
  if (!currentUser || !jindoCurrentCall) return;

  const { error } = await db.from("call_signals").insert({
    sender_id: currentUser.id,
    receiver_id: jindoCurrentCall.friendId,
    signal_type: type,
    signal_data: {
      callId: jindoCurrentCall.callId,
      mediaType: jindoCurrentCall.mediaType,
      ...data
    }
  });

  if (error) {
    console.error("Call signal error:", error.message);
    notify("تعذر إرسال إشارة المكالمة.");
  }
}

async function prepareJindoMedia(mediaType) {
  try {
    jindoLocalStream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: mediaType === "video"
    });

    const localVideo = $("localVideo");
    localVideo.srcObject = jindoLocalStream;
    localVideo.classList.toggle("hidden", mediaType !== "video");

    return true;
  } catch (error) {
    console.error("Media permission error:", error);
    notify("اسمح باستخدام الميكروفون والكاميرا من المتصفح.");
    return false;
  }
}

async function createJindoPeer() {
  const response = await fetch(
    `https://jindo-chat.metered.live/api/v1/turn/credentials?apiKey=${encodeURIComponent(METERED_TURN_API_KEY)}`
  );

  if (!response.ok) {
    throw new Error("Metered TURN credentials failed: " + response.status);
  }

  const iceServers = await response.json();

  if (!Array.isArray(iceServers) || iceServers.length === 0) {
    throw new Error("No TURN servers received.");
  }

  jindoPeer = new RTCPeerConnection({
    iceServers: iceServers
  });

  jindoLocalStream.getTracks().forEach(track => {
    jindoPeer.addTrack(track, jindoLocalStream);
  });

  jindoPeer.ontrack = event => {
    $("remoteVideo").srcObject = event.streams[0];
  };

  jindoPeer.onicecandidate = event => {
    if (event.candidate) {
      sendJindoSignal("ice", {
        candidate: event.candidate.toJSON()
      });
    }
  };

  jindoPeer.onconnectionstatechange = () => {
    $("callStatus").textContent =
      jindoPeer.connectionState === "connected"
        ? "المكالمة متصلة"
        : "حالة الاتصال: " + jindoPeer.connectionState;
  };

  return jindoPeer;
}

async function startJindoCall(mediaType) {
  if (!currentUser || !selectedUser) {
    notify("افتح محادثة صديق أولاً.");
    return;
  }

  if (!navigator.mediaDevices?.getUserMedia) {
    notify("افتح الموقع عبر HTTPS للسماح بالمكالمات.");
    return;
  }

  const allowed = await prepareJindoMedia(mediaType);
  if (!allowed) return;

  jindoCurrentCall = {
    callId: createJindoCallId(),
    friendId: selectedUser.id,
    mediaType,
    role: "caller"
  };

  $("callStatus").textContent = "جاري الاتصال...";
  $("callOverlay").classList.remove("hidden");

  try {
    await createJindoPeer();

    const offer = await jindoPeer.createOffer();
    await jindoPeer.setLocalDescription(offer);

    await sendJindoSignal("offer", {
      description: jindoPeer.localDescription.toJSON()
    });
  } catch (error) {
    console.error("Call start error:", error);
    notify("تعذر بدء المكالمة.");
    await endJindoCall(false);
  }
}

$("voiceCallBtn").onclick = () => startJindoCall("audio");
$("videoCallBtn").onclick = () => startJindoCall("video");

$("muteCallBtn").onclick = () => {
  if (!jindoLocalStream) return;

  const track = jindoLocalStream.getAudioTracks()[0];
  if (!track) return;

  track.enabled = !track.enabled;
  $("muteCallBtn").textContent =
    track.enabled ? "🎤 كتم" : "🔇 تشغيل الصوت";
};

$("cameraCallBtn").onclick = () => {
  if (!jindoLocalStream) return;

  const track = jindoLocalStream.getVideoTracks()[0];
  if (!track) {
    notify("الكاميرا غير مستخدمة في هذه المكالمة.");
    return;
  }

  track.enabled = !track.enabled;
  $("cameraCallBtn").textContent =
    track.enabled ? "📷 إيقاف الكاميرا" : "📷 تشغيل الكاميرا";
};

async function endJindoCall(notifyFriend = true) {
  if (notifyFriend && jindoCurrentCall) {
    await sendJindoSignal("hangup");
  }

  if (jindoPeer) {
    jindoPeer.close();
    jindoPeer = null;
  }

  if (jindoLocalStream) {
    jindoLocalStream.getTracks().forEach(track => track.stop());
    jindoLocalStream = null;
  }

  $("localVideo").srcObject = null;
  $("remoteVideo").srcObject = null;
  $("callOverlay").classList.add("hidden");

  jindoCurrentCall = null;
}

$("hangupCallBtn").onclick = () => endJindoCall(true);

// ========================================
// JiNDO Chat - Incoming Calls & Answering
// ========================================

let jindoIncomingCall = null;
let jindoPendingCandidates = [];

async function handleJindoCallSignal(signal) {
  if (!currentUser || signal.sender_id === currentUser.id) return;

  const data = signal.signal_data || {};

  // استقبال طلب مكالمة جديدة
  if (signal.signal_type === "offer") {
    if (jindoCurrentCall || jindoIncomingCall) {
      return;
    }

    jindoIncomingCall = {
      callId: data.callId,
      friendId: signal.sender_id,
      mediaType: data.mediaType,
      description: data.description
    };

    const { data: profile } = await db
      .from("profiles")
      .select("display_name")
      .eq("id", signal.sender_id)
      .maybeSingle();

    $("incomingCallTitle").textContent =
      data.mediaType === "video"
        ? "📹 مكالمة فيديو واردة"
        : "📞 مكالمة صوتية واردة";

    $("incomingCallerName").textContent =
      profile?.display_name || "مستخدم JiNDO Chat";

    $("incomingCallModal").classList.remove("hidden");
    return;
  }

  // تجاهل إشارات المكالمات غير الحالية
  if (
    !jindoCurrentCall ||
    data.callId !== jindoCurrentCall.callId ||
    signal.sender_id !== jindoCurrentCall.friendId
  ) return;

  // استقبال الرد على المكالمة
  if (signal.signal_type === "answer" && jindoPeer) {
    await jindoPeer.setRemoteDescription(
      new RTCSessionDescription(data.description)
    );

    for (const candidate of jindoPendingCandidates) {
      await jindoPeer.addIceCandidate(
        new RTCIceCandidate(candidate)
      );
    }

    jindoPendingCandidates = [];
    $("callStatus").textContent = "تم الرد، جاري توصيل الصوت والصورة...";
  }

  // استقبال بيانات الاتصال
  if (signal.signal_type === "ice" && jindoPeer) {
    const candidate = new RTCIceCandidate(data.candidate);

    if (jindoPeer.remoteDescription) {
      await jindoPeer.addIceCandidate(candidate);
    } else {
      jindoPendingCandidates.push(data.candidate);
    }
  }

  // رفض المكالمة أو إنهاؤها
  if (
    signal.signal_type === "hangup" ||
    signal.signal_type === "reject"
  ) {
    await endJindoCall(false);
    $("incomingCallModal").classList.add("hidden");
    jindoIncomingCall = null;

    notify(
      signal.signal_type === "reject"
        ? "تم رفض المكالمة."
        : "انتهت المكالمة."
    );
  }
}

// قبول المكالمة الواردة
$("acceptCallBtn").onclick = async () => {
  if (!jindoIncomingCall) return;

  const incoming = jindoIncomingCall;

  const allowed = await prepareJindoMedia(incoming.mediaType);
  if (!allowed) return;

  jindoCurrentCall = {
    callId: incoming.callId,
    friendId: incoming.friendId,
    mediaType: incoming.mediaType,
    role: "receiver"
  };

  jindoIncomingCall = null;
  $("incomingCallModal").classList.add("hidden");
  $("callOverlay").classList.remove("hidden");
  $("callStatus").textContent = "جاري توصيل المكالمة...";

  try {
    await createJindoPeer();

    await jindoPeer.setRemoteDescription(
      new RTCSessionDescription(incoming.description)
    );

    for (const candidate of jindoPendingCandidates) {
      await jindoPeer.addIceCandidate(
        new RTCIceCandidate(candidate)
      );
    }

    jindoPendingCandidates = [];

    const answer = await jindoPeer.createAnswer();
    await jindoPeer.setLocalDescription(answer);

    await sendJindoSignal("answer", {
      description: jindoPeer.localDescription.toJSON()
    });
  } catch (error) {
    console.error("Accept call error:", error);
    notify("تعذر الرد على المكالمة.");
    await endJindoCall(true);
  }
};

// رفض المكالمة الواردة
$("rejectCallBtn").onclick = async () => {
  if (!jindoIncomingCall) return;

  const incoming = jindoIncomingCall;

  jindoCurrentCall = {
    callId: incoming.callId,
    friendId: incoming.friendId,
    mediaType: incoming.mediaType
  };

  jindoIncomingCall = null;
  $("incomingCallModal").classList.add("hidden");

  await sendJindoSignal("reject");
  jindoCurrentCall = null;
};

// تنظيف قائمة ICE عند إنهاء المكالمة
const previousEndJindoCall = endJindoCall;

endJindoCall = async function(notifyFriend = true) {
  await previousEndJindoCall(notifyFriend);
  jindoPendingCandidates = [];
};

// ========================================
// JiNDO Chat - Create Group
// ========================================

async function createJindoGroup() {
  const nameInput = $("newGroupName");
  const descriptionInput = $("newGroupDescription");

  const name = nameInput?.value.trim();
  const description = descriptionInput?.value.trim() || "";

  if (!name) {
    notify("اكتب اسم المجموعة أولاً");
    return;
  }

  const button = $("confirmCreateGroup");

  if (button) {
    button.disabled = true;
    button.textContent = "جاري الإنشاء...";
  }

  try {
    const { data, error } = await db.rpc("create_jindo_group", {
      p_name: name,
      p_description: description
    });

    if (error) throw error;

    notify("تم إنشاء المجموعة بنجاح!");

    nameInput.value = "";
    if (descriptionInput) descriptionInput.value = "";

    $("createGroupModal")?.classList.add("hidden");

    await loadJindoGroups();

  } catch (error) {
    console.error("Create group error:", error);
    notify("تعذر إنشاء المجموعة: " + error.message);

  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = "إنشاء المجموعة";
    }
  }
}

// ========================================
// JiNDO Chat - Load and Open Groups
// ========================================

let selectedJindoGroup = null;

async function loadJindoGroups() {
  const list = $("groupsList");
  if (!list || !currentUser) return;

  const { data, error } = await db
    .from("group_members")
    .select(`
      group_id,
      groups (
        id,
        name,
        description
      )
    `)
    .eq("user_id", currentUser.id);

  if (error) {
    console.error("Load groups error:", error);
    return;
  }

  list.innerHTML = "";

  (data || []).forEach(item => {
    const group = item.groups;
    if (!group) return;

    const button = document.createElement("button");
    button.className = "friend-item";
    button.type = "button";

    const title = document.createElement("strong");
    title.textContent = "👥 " + group.name;

    const subtitle = document.createElement("small");
    subtitle.textContent = group.description || "مجموعة JiNDO";

    const details = document.createElement("span");
    details.append(title, subtitle);
    button.append(details);

    // فتح المجموعة عند الضغط عليها
    button.addEventListener("click", () => {
      openJindoGroup(group);
    });

    list.append(button);
  });
}

// فتح شاشة المجموعة
function openJindoGroup(group) {
  selectedJindoGroup = group;
  $("addGroupMemberBtn")?.classList.remove("hidden");
subscribeToGroupMessages();
loadGroupMessages();

  $("welcome")?.classList.add("hidden");
  $("conversation")?.classList.remove("hidden");

  $("friendName").textContent = group.name;
  $("friendCode").textContent = "مجموعة JiNDO";
  $("friendAvatar").textContent = "👥";

  $("messages").innerHTML = `
    <p class="empty">أهلاً بك في مجموعة ${escapeText(group.name)} 👋</p>
  `;

  $("messageInput").placeholder = "اكتب رسالة للمجموعة...";
}
// ربط زر إنشاء المجموعة
document.addEventListener("DOMContentLoaded", () => {
  $("confirmCreateGroup")?.addEventListener(
    "click",
    createJindoGroup
  );

  $("createGroupBtn")?.addEventListener("click", () => {
    $("createGroupModal")?.classList.remove("hidden");
  });
});
// ========================================
// JiNDO Chat - Load Group Messages
// ========================================

// ========================================
// JiNDO Chat - Group Messages with Profiles
// ========================================

async function loadGroupMessages() {
  if (!selectedJindoGroup || !currentUser) return;

  const messagesBox = $("messages");

  const { data, error } = await db
    .from("group_messages")
    .select("id, sender_id, content, created_at")
    .eq("group_id", selectedJindoGroup.id)
    .order("created_at", { ascending: true });

  if (error) {
    console.error("Load group messages error:", error);
    notify("تعذر تحميل رسائل المجموعة: " + error.message);
    return;
  }

  messagesBox.innerHTML = "";

  if (!data || data.length === 0) {
    messagesBox.innerHTML =
      '<p class="empty">لا توجد رسائل بعد. ابدأ المحادثة! 👋</p>';
    return;
  }

  // تحميل بيانات أصحاب الرسائل
  const senderIds = [...new Set(data.map(message => message.sender_id))];

  const { data: profiles, error: profilesError } = await db
    .from("profiles")
    .select("id, display_name, avatar_url")
    .in("id", senderIds);

  if (profilesError) {
    console.error("Load sender profiles error:", profilesError);
  }

  const profilesMap = new Map(
    (profiles || []).map(profile => [profile.id, profile])
  );

  data.forEach(message => {
    const profile = profilesMap.get(message.sender_id);
    const isMine = message.sender_id === currentUser.id;

    const messageElement = document.createElement("div");

    messageElement.className =
      "message " + (isMine ? "sent" : "received");

    const sender = document.createElement("small");
    sender.textContent = isMine
      ? "أنت"
      : profile?.display_name || "عضو المجموعة";

    const content = document.createElement("p");
    content.textContent = message.content;

    messageElement.append(sender, content);

    // صورة صاحب الرسالة
    if (profile?.avatar_url) {
      const avatar = document.createElement("img");
      avatar.src = profile.avatar_url;
      avatar.alt = "صورة صاحب الرسالة";
      avatar.className = "group-message-avatar";
      avatar.loading = "lazy";

      messageElement.prepend(avatar);
    }

    messagesBox.append(messageElement);
  });

  messagesBox.scrollTop = messagesBox.scrollHeight;
}
// ========================================
// JiNDO Chat - Group Realtime
// ========================================

let groupMessagesChannel = null;

function subscribeToGroupMessages() {
  if (!selectedJindoGroup) return;

  if (groupMessagesChannel) {
    db.removeChannel(groupMessagesChannel);
    groupMessagesChannel = null;
  }

  const groupId = selectedJindoGroup.id;

  groupMessagesChannel = db
    .channel("group-messages-" + groupId)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "group_messages",
        filter: "group_id=eq." + groupId
      },
      async () => {
        await loadGroupMessages();
      }
    )
    .subscribe();
}
// فتح نافذة إضافة أعضاء المجموعة
document.addEventListener("DOMContentLoaded", () => {
  $("addGroupMemberBtn")?.addEventListener("click", async () => {
    if (!selectedJindoGroup) {
      notify("افتح مجموعة أولاً");
      return;
    }

    $("addGroupMembersModal")?.classList.remove("hidden");

    await loadFriendsForGroupInvitation();
  });
});
async function loadFriendsForGroupInvitation() {
  const list = $("groupInviteFriendsList");

  if (!list || !currentUser || !selectedJindoGroup) return;

  list.innerHTML = '<p class="empty">جاري تحميل الأصدقاء...</p>';

  try {
    const { data: requests, error } = await db
      .from("friend_requests")
      .select("sender_id, receiver_id")
      .eq("status", "accepted")
      .or(
        `sender_id.eq.${currentUser.id},receiver_id.eq.${currentUser.id}`
      );

    if (error) throw error;

    const friendIds = [...new Set(
      (requests || []).map(request =>
        request.sender_id === currentUser.id
          ? request.receiver_id
          : request.sender_id
      )
    )];

    if (!friendIds.length) {
      list.innerHTML = '<p class="empty">لا يوجد أصدقاء لإضافتهم.</p>';
      return;
    }

    const { data: memberships, error: membershipError } = await db
      .from("group_members")
      .select("user_id")
      .eq("group_id", selectedJindoGroup.id);

    if (membershipError) throw membershipError;

    const memberIds = new Set(
      (memberships || []).map(member => member.user_id)
    );

    const { data: profiles, error: profileError } = await db
      .from("profiles")
      .select("id, display_name, user_code, avatar_url")
      .in("id", friendIds);

    if (profileError) throw profileError;

    list.innerHTML = "";

    (profiles || []).forEach(profile => {
      if (memberIds.has(profile.id)) return;

      const item = document.createElement("div");
      item.className = "friend-item";

      const avatar = document.createElement("span");
      avatar.className = "avatar";

      if (profile.avatar_url) {
        const img = document.createElement("img");
        img.src = profile.avatar_url;
        img.alt = "صورة " + profile.display_name;
        avatar.appendChild(img);
      } else {
        avatar.textContent = profile.display_name?.charAt(0) || "J";
      }

      const details = document.createElement("span");
      details.className = "friend-details";

      const name = document.createElement("strong");
      name.textContent = profile.display_name || "مستخدم";

      const code = document.createElement("small");
      code.textContent = profile.user_code || "";

      details.append(name, code);

      const inviteButton = document.createElement("button");
      inviteButton.className = "primary-btn";
      inviteButton.textContent = "دعوة";
      inviteButton.type = "button";

      inviteButton.addEventListener("click", () => {
        sendJindoGroupInvitation(profile.id, inviteButton);
      });

      item.append(avatar, details, inviteButton);
      list.appendChild(item);
    });

    if (!list.children.length) {
      list.innerHTML =
        '<p class="empty">كل أصدقائك أعضاء في المجموعة بالفعل.</p>';
    }

  } catch (error) {
    console.error("Invitation friends error:", error);
    list.innerHTML =
      '<p class="empty">تعذر تحميل الأصدقاء: ' +
      escapeText(error.message) + '</p>';
  }
}
async function sendJindoGroupInvitation(userId, button) {
  if (!currentUser || !selectedJindoGroup) {
    notify("افتح المجموعة أولاً");
    return;
  }

  button.disabled = true;
  button.textContent = "جاري الإرسال...";

  try {
    const { data, error } = await db.rpc(
      "send_jindo_group_invitation",
      {
        p_group_id: selectedJindoGroup.id,
        p_invitee_id: userId
      }
    );

    if (error) throw error;

    button.textContent = "تم إرسال الدعوة ✓";
    notify("تم إرسال دعوة المجموعة بنجاح!");

  } catch (error) {
    console.error("Send group invitation error:", error);

    button.disabled = false;
    button.textContent = "دعوة";

    if (error.message?.includes("مالك المجموعة")) {
      notify("مالك المجموعة فقط يمكنه دعوة الأعضاء.");
    } else {
      notify("تعذر إرسال الدعوة: " + error.message);
    }
  }
}
async function loadJindoGroupInvitations() {
  const list = $("groupInvitationsList");

  if (!list || !currentUser) return;

  list.innerHTML = '<p class="empty">جاري تحميل الدعوات...</p>';

  try {
    const { data: invitations, error } = await db
      .from("group_invitations")
      .select("id, group_id, inviter_id, created_at")
      .eq("invitee_id", currentUser.id)
      .eq("status", "pending")
      .order("created_at", { ascending: false });

    if (error) throw error;

    if (!invitations || invitations.length === 0) {
      list.innerHTML = '<p class="empty">لا توجد دعوات جديدة.</p>';
      return;
    }

    const groupIds = [...new Set(invitations.map(invite => invite.group_id))];
    const inviterIds = [...new Set(invitations.map(invite => invite.inviter_id))];

    const { data: groups, error: groupsError } = await db
      .from("groups")
      .select("id, name")
      .in("id", groupIds);

    if (groupsError) throw groupsError;

    const { data: profiles, error: profilesError } = await db
      .from("profiles")
      .select("id, display_name")
      .in("id", inviterIds);

    if (profilesError) throw profilesError;

    const groupsMap = new Map((groups || []).map(g => [g.id, g]));
    const profilesMap = new Map((profiles || []).map(p => [p.id, p]));

    list.innerHTML = "";

    invitations.forEach(invite => {
      const group = groupsMap.get(invite.group_id);
      const inviter = profilesMap.get(invite.inviter_id);

      if (!group) return;

      const item = document.createElement("div");
      item.className = "friend-item";

      const details = document.createElement("span");

      const name = document.createElement("strong");
      name.textContent = group.name;

      const sender = document.createElement("small");
      sender.textContent =
        "دعوة من: " + (inviter?.display_name || "مستخدم");

      details.append(name, sender);

      const actions = document.createElement("div");

      const accept = document.createElement("button");
      accept.className = "primary-btn";
      accept.textContent = "قبول";

      accept.onclick = () =>
        respondToJindoGroupInvitation(invite.id, "accepted", accept, reject);

      const reject = document.createElement("button");
      reject.className = "secondary-btn";
      reject.textContent = "رفض";

      reject.onclick = () =>
        respondToJindoGroupInvitation(invite.id, "rejected", accept, reject);

      actions.append(accept, reject);
      item.append(details, actions);
      list.append(item);
    });

    if (!list.children.length) {
      list.innerHTML = '<p class="empty">لا توجد دعوات جديدة.</p>';
    }

  } catch (error) {
    console.error("Load group invitations error:", error);
    list.innerHTML =
      '<p class="empty">تعذر تحميل الدعوات: ' +
      escapeText(error.message) + '</p>';
  }
}
async function respondToJindoGroupInvitation(
  invitationId,
  response,
  acceptButton,
  rejectButton
) {
  acceptButton.disabled = true;
  rejectButton.disabled = true;

  try {
    const { error } = await db.rpc(
      "respond_jindo_group_invitation",
      {
        p_invitation_id: invitationId,
        p_response: response
      }
    );

    if (error) throw error;

    notify(
      response === "accepted"
        ? "تم قبول الدعوة والانضمام للمجموعة! 🎉"
        : "تم رفض الدعوة."
    );

    await loadJindoGroupInvitations();
    await loadJindoGroups();

  } catch (error) {
    console.error("Respond invitation error:", error);

    notify("تعذر تنفيذ الطلب: " + error.message);

    acceptButton.disabled = false;
    rejectButton.disabled = false;
  }
}
document.addEventListener("DOMContentLoaded", () => {
  $("refreshGroupInvitationsBtn")?.addEventListener(
    "click",
    loadJindoGroupInvitations
  );
});