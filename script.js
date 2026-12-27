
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
  $("profileAvatar2").textContent =
    profile.display_name?.charAt(0) || "J";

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
}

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
    if (event === "SIGNED_OUT") {
      showLoggedOut();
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
      .select("id, display_name, user_code")
      .in("id", friendIds);

    if (profileError) throw profileError;

    list.innerHTML = "";

    profiles.forEach(friend => {
      const button = document.createElement("button");
      button.className = "friend-item";
      button.innerHTML = `
        <span class="avatar">${escapeText(friend.display_name.charAt(0))}</span>
        <span class="friend-details">
          <strong>${escapeText(friend.display_name)}</strong>
          <small>${escapeText(friend.user_code)}</small>
        </span>
      `;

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
  if (!currentUser || !friend) return;

  selectedUser = friend;
  currentConversation = friend.id;

  $("welcome").classList.add("hidden");
  $("conversation").classList.remove("hidden");

  $("friendName").textContent = friend.display_name;
  $("friendCode").textContent = friend.user_code;
  $("friendAvatar").textContent =
    friend.display_name?.charAt(0) || "J";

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

async function sendMessage() {
  if (!currentUser || !selectedUser) {
    notify("افتح محادثة أولاً.");
    return;
  }

  const content = $("messageInput").value.trim();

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

    $("messageInput").value = "";
    await loadMessages();
  } catch (error) {
    notify("تعذر إرسال الرسالة: " + error.message);
  } finally {
    $("sendMessageBtn").disabled = false;
  }
}

// Emoji picker
const jindoEmojis = [
  "😀","😃","😄","😁","😆","😅","😂","🤣",
  "😊","😍","🥰","😘","😎","🤩","🥳","😭",
  "😡","🤔","🤯","😴","👋","👍","👎","👏",
  "🙏","❤️","💚","🔥","⭐","🎮","🎯","🚀",
  "⚽","🏆","💯","💻","🎉","😈","🤝","✨"
];

function buildEmojiPicker() {
  const container = $("emojiList");
  if (!container) return;

  container.innerHTML = "";

  jindoEmojis.forEach(emoji => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = emoji;

    button.onclick = () => {
      $("messageInput").value += emoji;
      $("messageInput").focus();
    };

    container.appendChild(button);
  });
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
const originalOpenConversation = openConversation;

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
