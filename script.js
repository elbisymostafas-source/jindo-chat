/* ==========================================
   JiNDO Chat - Version 2
   Part 1: Accounts & Authentication
   ========================================== */

const db = window.db;

let currentUser = null;
let currentProfile = null;
let selectedUser = null;
let foundUser = null;
let messageTimer = null;
let loadingFriends = false;

const $ = id => document.getElementById(id);

function notify(message) {
  alert(message);
}

function escapeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function showModal(id) {
  $(id)?.classList.remove("hidden");
}

function hideModal(id) {
  $(id)?.classList.add("hidden");
}

function showAuthMessage(message, color = "#ef4444") {
  const element = $("authMessage");
  if (!element) return;

  element.textContent = message;
  element.style.color = color;
}

function showLoggedOut() {
  currentUser = null;
  currentProfile = null;
  selectedUser = null;

  if (messageTimer) {
    clearInterval(messageTimer);
    messageTimer = null;
  }

  $("guestAccount")?.classList.remove("hidden");
  $("myAccount")?.classList.add("hidden");

  $("accountBtn")?.classList.remove("hidden");
  $("logoutBtn")?.classList.add("hidden");

  $("profileName").textContent = "زائر";
  $("profileCode").textContent = "غير مسجل";
  $("profileAvatar").textContent = "J";

  $("friendsList").innerHTML =
    '<p class="empty">سجل الدخول لعرض أصدقائك</p>';

  $("friendRequestsList").innerHTML =
    '<p class="empty">سجل الدخول لعرض الطلبات</p>';

  $("conversation")?.classList.add("hidden");
  $("welcome")?.classList.remove("hidden");
}

function showLoggedIn(profile) {
  currentProfile = profile;

  $("guestAccount")?.classList.add("hidden");
  $("myAccount")?.classList.remove("hidden");

  $("accountBtn")?.classList.add("hidden");
  $("logoutBtn")?.classList.remove("hidden");

  $("profileName2").textContent = profile.display_name;
  $("profileCode2").textContent = profile.user_code;

  $("profileAvatar2").textContent =
    profile.display_name.charAt(0).toUpperCase();

  $("displayMyCode").textContent = profile.user_code;
  $("settingsName").value = profile.display_name;

  hideModal("accountModal");
  $("welcome")?.classList.remove("hidden");
}

async function loadProfile(user) {
  currentUser = user;

  const { data, error } = await db
    .from("profiles")
    .select("id, display_name, user_code, avatar_url")
    .eq("id", user.id)
    .single();

  if (error) {
    console.error(error.message);
    notify("تعذر تحميل الحساب: " + error.message);
    return;
  }

  showLoggedIn(data);
  await loadFriends();
}

/* ==========================================
   Authentication
   ========================================== */

let registerMode = true;

function setAuthMode(register) {
  registerMode = register;

  $("registerFields").classList.toggle("hidden", !register);
  $("loginFields").classList.toggle("hidden", register);

  $("registerBtn").classList.toggle("hidden", !register);
  $("loginBtn").classList.toggle("hidden", register);

  $("authTitle").textContent = register
    ? "إنشاء حساب جديد"
    : "تسجيل الدخول";

  $("switchAuth").textContent = register
    ? "لدي حساب بالفعل؟ تسجيل الدخول"
    : "ليس لدي حساب؟ إنشاء حساب";

  showAuthMessage("");
}

$("switchAuth").onclick = () => {
  setAuthMode(!registerMode);
};

$("accountBtn").onclick = () => {
  setAuthMode(true);
  showModal("accountModal");
};

$("welcomeAccount").onclick = () => {
  setAuthMode(true);
  showModal("accountModal");
};

$("registerBtn").onclick = async () => {
  const name = $("regName").value.trim();
  const email = $("regEmail").value.trim();
  const password = $("regPassword").value;

  if (!name || !email || !password) {
    showAuthMessage("اكتب جميع البيانات.");
    return;
  }

  if (password.length < 6) {
    showAuthMessage("كلمة المرور يجب أن تكون 6 أحرف على الأقل.");
    return;
  }

  $("registerBtn").disabled = true;

  try {
    const redirectUrl =
      window.location.origin + window.location.pathname;

    const { data, error } = await db.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: name },
        emailRedirectTo: redirectUrl
      }
    });

    if (error) throw error;

    if (data.session) {
      await loadProfile(data.user);
      notify("تم إنشاء الحساب بنجاح!");
    } else {
      showAuthMessage(
        "تم إنشاء الحساب! افتح بريدك لتأكيد الحساب.",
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
  const email = $("loginEmail").value.trim();
  const password = $("loginPassword").value;

  if (!email || !password) {
    showAuthMessage("اكتب البريد وكلمة المرور.");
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
};

/* ==========================================
   Logout & Initialization
   ========================================== */

async function logout() {
  const { error } = await db.auth.signOut();

  if (error) {
    notify(error.message);
    return;
  }

  showLoggedOut();
  hideModal("settingsModal");
}

$("logoutBtn").onclick = logout;
$("settingsLogoutBtn").onclick = logout;

async function initializeApp() {
  if (!db) {
    notify("إعدادات Supabase غير مكتملة.");
    return;
  }

  const { data, error } = await db.auth.getSession();

  if (error) {
    notify(error.message);
    return;
  }

  if (data.session?.user) {
    await loadProfile(data.session.user);
  } else {
    showLoggedOut();
  }

  db.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") {
      showLoggedOut();
    }
  });
}
/* ==========================================
   Part 2: User Codes & Friends
   ========================================== */

// My account code
$("myCodeBtn").onclick = () => {
  if (!currentProfile) {
    notify("سجل الدخول أولاً.");
    return;
  }

  $("displayMyCode").textContent = currentProfile.user_code;
  showModal("codeModal");
};

async function copyUserCode() {
  if (!currentProfile) {
    notify("سجل الدخول أولاً.");
    return;
  }

  try {
    await navigator.clipboard.writeText(currentProfile.user_code);
    notify("تم نسخ الكود بنجاح!");
  } catch {
    notify("كودك هو: " + currentProfile.user_code);
  }
}

$("copyCode").onclick = copyUserCode;
$("copyMyCode").onclick = copyUserCode;


// Search users
$("searchBtn").onclick = () => {
  if (!currentUser) {
    notify("سجل الدخول أولاً.");
    return;
  }

  foundUser = null;
  $("searchCode").value = "";
  $("searchResult").textContent = "";
  $("sendFriendRequestBtn").classList.add("hidden");

  showModal("searchModal");
};


$("findUserBtn").onclick = async () => {
  const code = $("searchCode").value.trim().toUpperCase();

  if (!currentUser) return;

  if (!code) {
    $("searchResult").textContent = "اكتب كود المستخدم.";
    return;
  }

  $("findUserBtn").disabled = true;
  $("searchResult").textContent = "جاري البحث...";

  try {
    const { data: profile, error } = await db
      .from("profiles")
      .select("id, display_name, user_code")
      .eq("user_code", code)
      .maybeSingle();

    if (error) throw error;

    if (!profile) {
      foundUser = null;
      $("searchResult").textContent = "لم يتم العثور على المستخدم.";
      return;
    }

    if (profile.id === currentUser.id) {
      $("searchResult").textContent = "هذا كود حسابك أنت!";
      return;
    }

    foundUser = profile;

    const { data: existing, error: requestError } = await db
      .from("friend_requests")
      .select("id, sender_id, receiver_id, status")
      .or(
        `and(sender_id.eq.${currentUser.id},receiver_id.eq.${profile.id}),and(sender_id.eq.${profile.id},receiver_id.eq.${currentUser.id})`
      );

    if (requestError) throw requestError;

    const relation = (existing || []).find(r =>
      r.status === "accepted" || r.status === "pending"
    );

    if (relation) {
      $("searchResult").textContent =
        relation.status === "accepted"
          ? "هذا المستخدم صديقك بالفعل."
          : "يوجد طلب صداقة بينكما بالفعل.";

      return;
    }

    $("searchResult").textContent =
      "تم العثور على: " + profile.display_name;

    $("sendFriendRequestBtn").classList.remove("hidden");

  } catch (error) {
    $("searchResult").textContent = "خطأ: " + error.message;
  } finally {
    $("findUserBtn").disabled = false;
  }
};


// Send friend request
$("sendFriendRequestBtn").onclick = async () => {
  if (!currentUser || !foundUser) return;

  const button = $("sendFriendRequestBtn");
  button.disabled = true;

  try {
    const { error } = await db
      .from("friend_requests")
      .insert({
        sender_id: currentUser.id,
        receiver_id: foundUser.id,
        status: "pending"
      });

    if (error) throw error;

    notify("تم إرسال طلب الصداقة!");
    button.classList.add("hidden");

  } catch (error) {
    notify("تعذر إرسال الطلب: " + error.message);
  } finally {
    button.disabled = false;
  }
};


// Load friends and requests
async function loadFriends() {
  if (!currentUser || loadingFriends) return;

  loadingFriends = true;

  const list = $("friendsList");
  const requestsList = $("friendRequestsList");

  list.innerHTML = '<p class="empty">جاري التحميل...</p>';
  requestsList.innerHTML = '<p class="empty">جاري التحميل...</p>';

  try {
    const { data: requests, error } = await db
      .from("friend_requests")
      .select("id, sender_id, receiver_id, status")
      .or(
        `sender_id.eq.${currentUser.id},receiver_id.eq.${currentUser.id}`
      );

    if (error) throw error;

    const pending = (requests || []).filter(r =>
      r.status === "pending" &&
      r.receiver_id === currentUser.id
    );

    const accepted = (requests || []).filter(r =>
      r.status === "accepted"
    );

    requestsList.innerHTML = "";

    if (!pending.length) {
      requestsList.innerHTML =
        '<p class="empty">لا توجد طلبات جديدة.</p>';
    }

    for (const request of pending) {
      const { data: profile, error: profileError } = await db
        .from("profiles")
        .select("id, display_name, user_code")
        .eq("id", request.sender_id)
        .maybeSingle();

      if (profileError) throw profileError;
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
      accept.textContent = "قبول";
      accept.onclick = () => acceptFriendRequest(request, profile);

      const reject = document.createElement("button");
      reject.className = "secondary-btn";
      reject.textContent = "رفض";
      reject.onclick = () => rejectFriendRequest(request, profile);

      info.append(name, code, accept, reject);
      item.appendChild(info);
      requestsList.appendChild(item);
    }

    list.innerHTML = "";

    if (!accepted.length) {
      list.innerHTML =
        '<p class="empty">لا توجد محادثات حتى الآن.</p>';
    }

    for (const request of accepted) {
      const otherId = request.sender_id === currentUser.id
        ? request.receiver_id
        : request.sender_id;

      const { data: profile, error: profileError } = await db
        .from("profiles")
        .select("id, display_name, user_code")
        .eq("id", otherId)
        .maybeSingle();

      if (profileError) throw profileError;
      if (!profile) continue;

      const item = document.createElement("button");
      item.className = "secondary-btn";
      item.style.marginBottom = "8px";
      item.textContent =
        "🟢 " + profile.display_name + " · " + profile.user_code;

      item.onclick = () => openConversation(profile);

      list.appendChild(item);
    }

  } catch (error) {
    console.error(error);

    list.innerHTML =
      '<p class="empty">تعذر تحميل الأصدقاء.</p>';

    requestsList.innerHTML =
      '<p class="empty">تعذر تحميل الطلبات.</p>';

  } finally {
    loadingFriends = false;
  }
}


// Accept request
async function acceptFriendRequest(request, profile) {
  try {
    const { error } = await db
      .from("friend_requests")
      .update({ status: "accepted" })
      .eq("id", request.id)
      .eq("receiver_id", currentUser.id)
      .eq("status", "pending");

    if (error) throw error;

    notify("تم قبول طلب " + profile.display_name);
    await loadFriends();

  } catch (error) {
    notify("تعذر قبول الطلب: " + error.message);
  }
}


// Reject request
async function rejectFriendRequest(request, profile) {
  if (!confirm("هل تريد رفض طلب الصداقة؟")) return;

  try {
    const { error } = await db
      .from("friend_requests")
      .update({ status: "rejected" })
      .eq("id", request.id)
      .eq("receiver_id", currentUser.id)
      .eq("status", "pending");

    if (error) throw error;

    notify("تم رفض طلب الصداقة.");
    await loadFriends();

  } catch (error) {
    notify("تعذر رفض الطلب: " + error.message);
  }
}


$("refreshFriendsBtn").onclick = loadFriends;
$("refreshRequestsBtn").onclick = loadFriends;
/* ==========================================
   Part 3: Chat & Messages
   ========================================== */

// Open conversation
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
    if (selectedUser?.id === user.id) {
      loadMessages();
    }
  }, 4000);
}


// Display messages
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
    console.error("Messages:", error.message);
    return;
  }

  const container = $("messages");
  container.innerHTML = "";

  for (const message of data || []) {
    const bubble = document.createElement("div");

    bubble.className =
      message.sender_id === currentUser.id
        ? "message sent"
        : "message received";

    const body = document.createElement("div");
    const content = message.content;

    if (content.startsWith("[IMAGE]")) {
      const url = content.slice(7);

      if (url.startsWith("https://")) {
        const img = document.createElement("img");
        img.src = url;
        img.alt = "صورة مرسلة";
        img.style.maxWidth = "230px";
        img.style.maxHeight = "250px";
        img.style.borderRadius = "12px";
        body.appendChild(img);
      }

    } else if (content.startsWith("[GIF]")) {
      const url = content.slice(5);

      if (url.startsWith("https://")) {
        const img = document.createElement("img");
        img.src = url;
        img.alt = "GIF";
        img.style.maxWidth = "220px";
        img.style.borderRadius = "12px";
        body.appendChild(img);
      }

    } else if (content.startsWith("[AUDIO]")) {
      const url = content.slice(7);

      if (url.startsWith("https://")) {
        const audio = document.createElement("audio");
        audio.src = url;
        audio.controls = true;
        audio.style.maxWidth = "220px";
        body.appendChild(audio);
      }

    } else {
      body.textContent = content;
    }

    const time = document.createElement("small");
    time.textContent = new Date(message.created_at)
      .toLocaleTimeString("ar-EG", {
        hour: "2-digit",
        minute: "2-digit"
      });

    bubble.append(body, time);
    container.appendChild(bubble);
  }

  if (!data || data.length === 0) {
    container.textContent = "ابدأ المحادثة الآن! 👋";
  }

  container.scrollTop = container.scrollHeight;
}

 async function sendMessage() {
  if (!currentUser || !selectedUser) {
    notify("افتح محادثة أولاً.");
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


// Emoji picker
const emojis = [
  "😀", "😃", "😄", "😁", "😆", "😅", "😂",
  "🙂", "🙃", "😉", "😊", "😍", "🥰", "😎",
  "🤩", "😘", "😭", "😢", "😡", "👍", "👎",
  "👋", "🙏", "❤️", "💚", "💙", "🔥", "🎮",
  "⚽", "🏆", "🎉", "✨", "💯", "🤝", "😴"
];

function buildEmojiPicker() {
  const container = $("emojiList");
  container.innerHTML = "";

  emojis.forEach(emoji => {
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

$("emojiBtn").onclick = () => {
  $("emojiPanel").classList.toggle("hidden");
  $("gifPanel").classList.add("hidden");
};


// GIF search using Tenor
const TENOR_API_KEY = "";

$("gifBtn").onclick = () => {
  $("gifPanel").classList.toggle("hidden");
  $("emojiPanel").classList.add("hidden");
};

let gifSearchTimer = null;

$("gifSearch").addEventListener("input", () => {
  clearTimeout(gifSearchTimer);

  const query = $("gifSearch").value.trim();

  if (!query) {
    $("gifResults").innerHTML = "<p>اكتب كلمة للبحث عن GIF.</p>";
    return;
  }

  $("gifResults").innerHTML = "<p>جاري البحث...</p>";

  gifSearchTimer = setTimeout(() => {
    searchGIFs(query);
  }, 500);
});

async function searchGIFs(query) {
  if (!TENOR_API_KEY) {
    $("gifResults").innerHTML =
      "<p>البحث عن GIF يحتاج مفتاح Tenor API. سنكمل إعداده لاحقاً.</p>";
    return;
  }

  try {
    const url =
      `https://tenor.googleapis.com/v2/search?q=${encodeURIComponent(query)}&key=${TENOR_API_KEY}&limit=12&media_filter=gif`;

    const response = await fetch(url);

    if (!response.ok) throw new Error("تعذر البحث عن GIF");

    const result = await response.json();

    $("gifResults").innerHTML = "";

    for (const item of result.results || []) {
      const media = item.media_formats?.gif;
      if (!media?.url) continue;

      const button = document.createElement("button");
      button.type = "button";

      const image = document.createElement("img");
      image.src = media.url;
      image.alt = "GIF";
      image.style.width = "100px";
      image.style.borderRadius = "8px";

      button.appendChild(image);

      button.onclick = () => sendGIF(media.url);

      $("gifResults").appendChild(button);
    }

    if (!result.results?.length) {
      $("gifResults").textContent = "لم يتم العثور على نتائج.";
    }

  } catch (error) {
    $("gifResults").textContent = error.message;
  }
}

async function sendGIF(url) {
  if (!currentUser || !selectedUser) {
    notify("افتح محادثة أولاً.");
    return;
  }

  try {
    const { error } = await db
      .from("messages")
      .insert({
        sender_id: currentUser.id,
        receiver_id: selectedUser.id,
        content: "[GIF]" + url
      });

    if (error) throw error;

    $("gifPanel").classList.add("hidden");
    await loadMessages();

  } catch (error) {
    notify("تعذر إرسال GIF: " + error.message);
  }
}
/* ==========================================
   Part 4: Image Upload & Voice Messages
   ========================================== */

// Upload a file to Supabase Storage
async function uploadChatFile(file) {
  if (!currentUser || !selectedUser) {
    throw new Error("افتح محادثة أولاً.");
  }

  const filePath =
    `${currentUser.id}/${Date.now()}-${Math.random().toString(36).slice(2)}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;

  const { error } = await db.storage
    .from("chat-files")
    .upload(filePath, file, {
      cacheControl: "3600",
      upsert: false
    });

  if (error) throw error;

  const { data } = db.storage
    .from("chat-files")
    .getPublicUrl(filePath);

  return data.publicUrl;
}


// Send image
$("attachBtn").onclick = () => {
  $("imageInput").click();
};

$("imageInput").onchange = async event => {
  const file = event.target.files[0];

  if (!file) return;

  if (!file.type.startsWith("image/")) {
    notify("اختار ملف صورة فقط.");
    event.target.value = "";
    return;
  }

  if (file.size > 8 * 1024 * 1024) {
    notify("حجم الصورة أكبر من 8 ميجابايت.");
    event.target.value = "";
    return;
  }

  try {
    notify("جاري رفع الصورة...");

    const url = await uploadChatFile(file);

    const { error } = await db.from("messages").insert({
      sender_id: currentUser.id,
      receiver_id: selectedUser.id,
      content: "[IMAGE]" + url
    });

    if (error) throw error;

    await loadMessages();
    notify("تم إرسال الصورة بنجاح.");

  } catch (error) {
    notify("فشل إرسال الصورة: " + error.message);
  }

  event.target.value = "";
};


// Voice message recording
let voiceRecorder = null;
let voiceChunks = [];
let voiceStream = null;

$("voiceMessageBtn").onclick = async () => {
  if (!currentUser || !selectedUser) {
    notify("افتح محادثة أولاً.");
    return;
  }

  // Stop recording if already recording
  if (voiceRecorder && voiceRecorder.state === "recording") {
    voiceRecorder.stop();
    $("voiceMessageBtn").textContent = "🎙️";
    return;
  }

  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    notify("تسجيل الصوت غير مدعوم في هذا المتصفح.");
    return;
  }

  try {
    voiceStream = await navigator.mediaDevices.getUserMedia({
      audio: true
    });

    voiceChunks = [];

    voiceRecorder = new MediaRecorder(voiceStream);

    voiceRecorder.ondataavailable = event => {
      if (event.data.size > 0) {
        voiceChunks.push(event.data);
      }
    };

    voiceRecorder.onstop = async () => {
      const audioBlob = new Blob(voiceChunks, {
        type: voiceRecorder.mimeType || "audio/webm"
      });

      voiceStream.getTracks().forEach(track => track.stop());
      voiceStream = null;

      if (audioBlob.size === 0) {
        notify("لم يتم تسجيل صوت.");
        return;
      }

      try {
        notify("جاري إرسال الرسالة الصوتية...");

        const audioFile = new File(
          [audioBlob],
          `voice-${Date.now()}.webm`,
          { type: audioBlob.type }
        );

        const url = await uploadChatFile(audioFile);

        const { error } = await db.from("messages").insert({
          sender_id: currentUser.id,
          receiver_id: selectedUser.id,
          content: "[AUDIO]" + url
        });

        if (error) throw error;

        await loadMessages();
        notify("تم إرسال الرسالة الصوتية.");

      } catch (error) {
        notify("فشل إرسال الصوت: " + error.message);
      }
    };

    voiceRecorder.start();
    $("voiceMessageBtn").textContent = "⏹️";
    notify("التسجيل بدأ. اضغط الزر مرة أخرى للإيقاف.");

  } catch (error) {
    notify("لم نتمكن من استخدام الميكروفون: " + error.message);
  }
};
/* ==========================================
   Part 6: Settings
   ========================================== */

// Open settings
$("topSettingsBtn").onclick = () => {
  if (!currentUser) return;

  $("settingsName").value =
    currentProfile?.display_name || "";

  $("settingsModal").classList.remove("hidden");
};


// Save display name
$("saveNameBtn").onclick = async () => {
  if (!currentUser) return;

  const name = $("settingsName").value.trim();

  if (name.length < 2 || name.length > 30) {
    notify("الاسم يجب أن يكون من حرفين إلى 30 حرفًا.");
    return;
  }

  const { error } = await db
    .from("profiles")
    .update({ display_name: name })
    .eq("id", currentUser.id);

  if (error) {
    notify("تعذر تغيير الاسم: " + error.message);
    return;
  }

  currentProfile.display_name = name;

  $("profileName").textContent = name;
  $("profileName2").textContent = name;

  if (selectedUser?.id === currentUser.id) {
    $("friendName").textContent = name;
  }

  notify("تم تغيير الاسم بنجاح.");
};


// Theme settings
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("jindo-theme", theme);
}

$("themeSelect").onchange = event => {
  applyTheme(event.target.value);
};


// Language settings
function applyLanguage(language) {
  document.documentElement.lang = language;
  document.documentElement.dir =
    language === "ar" ? "rtl" : "ltr";

  localStorage.setItem("jindo-language", language);

  notify(
    language === "ar"
      ? "تم اختيار العربية."
      : "English selected."
  );
}

$("languageSelect").onchange = event => {
  applyLanguage(event.target.value);
};


// Restore saved settings
function restoreSettings() {
  const theme =
    localStorage.getItem("jindo-theme") || "dark";

  const language =
    localStorage.getItem("jindo-language") || "ar";

  $("themeSelect").value = theme;
  $("languageSelect").value = language;

  applyTheme(theme);

  document.documentElement.lang = language;
  document.documentElement.dir =
    language === "ar" ? "rtl" : "ltr";
}


// Local preference switches
[
  "notificationsToggle",
  "soundToggle",
  "onlineToggle",
  "lastSeenToggle"
].forEach(id => {
  const saved = localStorage.getItem("jindo-" + id);

  if (saved !== null) {
    $(id).checked = saved === "true";
  }

  $(id).onchange = () => {
    localStorage.setItem(
      "jindo-" + id,
      String($(id).checked)
    );
  };
});


// Close modals
document.querySelectorAll("[data-close]").forEach(button => {
  button.onclick = () => {
    const modal = button.closest(".modal");
    if (modal) modal.classList.add("hidden");
  };
});


// Settings logout
$("settingsLogoutBtn").onclick = async () => {
  $("settingsModal").classList.add("hidden");
  await db.auth.signOut();
};


// Initialize settings
restoreSettings();
/* ==========================================
   Part 7: Navigation & Interface
   ========================================== */

// Open and close sidebar
$("menuBtn").onclick = () => {
  $("sidebar").classList.toggle("open");
};


// Close sidebar when clicking outside
document.addEventListener("click", event => {
  const sidebar = $("sidebar");
  const menuBtn = $("menuBtn");

  if (
    sidebar.classList.contains("open") &&
    !sidebar.contains(event.target) &&
    !menuBtn.contains(event.target)
  ) {
    sidebar.classList.remove("open");
  }
});


// Open conversation from friends list
function createFriendItem(friend) {
  const button = document.createElement("button");

  button.className = "friend-item";
  button.type = "button";

  const avatar = document.createElement("span");
  avatar.className = "friend-avatar";
  avatar.textContent =
    friend.display_name?.charAt(0).toUpperCase() || "?";

  const details = document.createElement("span");

  const name = document.createElement("strong");
  name.textContent = friend.display_name || "مستخدم";

  const code = document.createElement("small");
  code.textContent = friend.user_code || "";

  details.append(name, code);
  button.append(avatar, details);

  button.onclick = () => openConversation(friend);

  return button;
}


// Close conversation
function closeConversation() {
  selectedUser = null;

  if (messageTimer) {
    clearInterval(messageTimer);
    messageTimer = null;
  }

  $("conversation").classList.add("hidden");
  $("welcome").classList.remove("hidden");
}


// Refresh current chat
$("chatMenuBtn").onclick = () => {
  if (selectedUser) {
    loadMessages();
  }
};


// Welcome account button
$("welcomeAccount").onclick = () => {
  $("accountBtn").click();
};


// Build emoji picker
buildEmojiPicker();


// Start application
initializeApp();
/* ==========================================
   Part 8: JiNDO Voice & Video Calls
   ========================================== */

let jindoPeer = null;
let jindoStream = null;
let jindoCallId = null;
let jindoCallType = "audio";
let jindoProcessedSignals = new Set();
let jindoRemoteReady = false;
let jindoPendingCandidates = [];
let jindoPolling = false;

const jindoCallConfig = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" }
  ]
};


// Create call interface
function createCallInterface() {
  if ($("jindoCallBox")) return;

  const box = document.createElement("div");
  box.id = "jindoCallBox";

  box.style.cssText = `
    position:fixed;
    inset:0;
    z-index:99999;
    background:#101010;
    color:white;
    display:none;
    flex-direction:column;
    align-items:center;
    justify-content:center;
    gap:20px;
    padding:20px;
  `;

  box.innerHTML = `
    <h2 id="jindoCallTitle">JiNDO Call</h2>
    <p id="jindoCallStatus">جاري الاتصال...</p>

    <video id="jindoRemoteVideo"
      autoplay playsinline
      style="width:100%;max-width:600px;max-height:55vh;
      background:#222;border-radius:15px;object-fit:contain">
    </video>

    <video id="jindoLocalVideo"
      autoplay muted playsinline
      style="width:130px;height:170px;position:absolute;
      bottom:110px;right:20px;background:#333;
      border-radius:12px;object-fit:cover">
    </video>

    <button id="jindoHangup"
      style="background:#ef4444;color:white;border:0;
      padding:15px 35px;border-radius:30px;font-size:18px">
      إنهاء المكالمة
    </button>
  `;

  document.body.appendChild(box);

  $("jindoHangup").onclick = endJindoCall;
}


// Send signal to Supabase
async function sendJindoSignal(type, data = {}) {
  if (!currentUser || !selectedUser || !jindoCallId) {
    throw new Error("بيانات المكالمة غير مكتملة.");
  }

  const { error } = await db
    .from("call_signals")
    .insert({
      sender_id: currentUser.id,
      receiver_id: selectedUser.id,
      signal_type: type,
      signal_data: {
        ...data,
        call_id: jindoCallId
      }
    });

  if (error) throw error;
}


// Get microphone and camera
async function getJindoMedia(videoEnabled) {
  return await navigator.mediaDevices.getUserMedia({
    audio: true,
    video: videoEnabled
  });
}


// Prepare connection
async function prepareJindoPeer(videoEnabled) {
  jindoPeer = new RTCPeerConnection(jindoCallConfig);

  jindoRemoteReady = false;
  jindoPendingCandidates = [];

  jindoPeer.onicecandidate = async event => {
    if (event.candidate) {
      try {
        await sendJindoSignal("ice", {
          candidate: event.candidate
        });
      } catch (error) {
        console.error(error);
      }
    }
  };

  jindoPeer.ontrack = event => {
    $("jindoRemoteVideo").srcObject = event.streams[0];
  };

  jindoPeer.onconnectionstatechange = () => {
    const state = jindoPeer.connectionState;

    if (state === "connected") {
      $("jindoCallStatus").textContent = "تم الاتصال 💚";
    }

    if (state === "failed" || state === "disconnected") {
      $("jindoCallStatus").textContent =
        "الاتصال غير مستقر. حاول الاتصال مرة أخرى.";
    }
  };

  jindoStream = await getJindoMedia(videoEnabled);

  jindoStream.getTracks().forEach(track => {
    jindoPeer.addTrack(track, jindoStream);
  });

  $("jindoLocalVideo").srcObject = jindoStream;

  $("jindoLocalVideo").style.display =
    videoEnabled ? "block" : "none";

  $("jindoRemoteVideo").style.display =
    videoEnabled ? "block" : "none";

  $("jindoCallBox").style.display = "flex";
}


// Apply received ICE candidates
async function applyPendingJindoCandidates() {
  if (!jindoPeer || !jindoRemoteReady) return;

  for (const candidate of jindoPendingCandidates) {
    try {
      await jindoPeer.addIceCandidate(
        new RTCIceCandidate(candidate)
      );
    } catch (error) {
      console.error("ICE:", error);
    }
  }

  jindoPendingCandidates = [];
}


// Start a call
async function startJindoCall(type) {
  if (!currentUser || !selectedUser) {
    notify("افتح محادثة مع صديق أولاً.");
    return;
  }

  if (jindoPeer) {
    notify("هناك مكالمة جارية بالفعل.");
    return;
  }

  try {
    jindoCallType = type;
    jindoCallId = crypto.randomUUID();

    await prepareJindoPeer(type === "video");

    $("jindoCallTitle").textContent =
      type === "video" ? "مكالمة فيديو" : "مكالمة صوتية";

    $("jindoCallStatus").textContent = "جاري الاتصال...";

    const offer = await jindoPeer.createOffer();

    await jindoPeer.setLocalDescription(offer);

    await sendJindoSignal("offer", {
      description: offer,
      call_type: type
    });

  } catch (error) {
    notify("تعذر بدء المكالمة: " + error.message);
    await endJindoCall();
  }
}


// Receive an incoming offer
async function receiveJindoOffer(signal) {
  if (jindoPeer) return;

  const accepted = confirm(
    "لديك مكالمة واردة. هل تريد الرد؟"
  );

  if (!accepted) {
    jindoCallId = signal.signal_data?.call_id;
    selectedUser = {
      id: signal.sender_id
    };

    await sendJindoSignal("hangup", {});
    jindoCallId = null;
    selectedUser = null;
    return;
  }

  const { data: friend, error } = await db
    .from("profiles")
    .select("id, display_name, user_code")
    .eq("id", signal.sender_id)
    .single();

  if (error) {
    notify("تعذر العثور على صاحب المكالمة.");
    return;
  }

  selectedUser = friend;
  jindoCallId = signal.signal_data.call_id;
  jindoCallType =
    signal.signal_data.call_type || "audio";

  try {
    await prepareJindoPeer(jindoCallType === "video");

    $("jindoCallTitle").textContent =
      jindoCallType === "video"
        ? "مكالمة فيديو"
        : "مكالمة صوتية";

    await jindoPeer.setRemoteDescription(
      new RTCSessionDescription(
        signal.signal_data.description
      )
    );

    jindoRemoteReady = true;
    await applyPendingJindoCandidates();

    const answer = await jindoPeer.createAnswer();

    await jindoPeer.setLocalDescription(answer);

    await sendJindoSignal("answer", {
      description: answer
    });

  } catch (error) {
    notify("تعذر الرد على المكالمة: " + error.message);
    await endJindoCall();
  }
}


// Process incoming signals
async function processJindoSignal(signal) {
  if (jindoProcessedSignals.has(signal.id)) return;

  jindoProcessedSignals.add(signal.id);

  const data = signal.signal_data || {};

  if (signal.signal_type === "offer") {
    if (jindoPeer) return;

    await receiveJindoOffer(signal);
    return;
  }

  if (!jindoPeer || data.call_id !== jindoCallId) {
    return;
  }

  if (signal.signal_type === "answer") {
    if (jindoPeer.signalingState === "have-local-offer") {
      await jindoPeer.setRemoteDescription(
        new RTCSessionDescription(data.description)
      );

      jindoRemoteReady = true;
      await applyPendingJindoCandidates();
    }
  }

  if (signal.signal_type === "ice" && data.candidate) {
    if (jindoRemoteReady) {
      await jindoPeer.addIceCandidate(
        new RTCIceCandidate(data.candidate)
      );
    } else {
      jindoPendingCandidates.push(data.candidate);
    }
  }

  if (signal.signal_type === "hangup") {
    await endJindoCall(false);
    notify("انتهت المكالمة.");
  }
}


// Check for incoming signals
async function checkJindoSignals() {
  if (!currentUser || jindoPolling) return;

  jindoPolling = true;

  try {
    const { data, error } = await db
      .from("call_signals")
      .select("*")
      .eq("receiver_id", currentUser.id)
      .order("created_at", { ascending: true })
      .limit(30);

    if (error) throw error;

    for (const signal of data || []) {
      if (jindoProcessedSignals.has(signal.id)) continue;

      try {
        await processJindoSignal(signal);
      } catch (error) {
        console.error("Call signal:", error);
      }
    }

  } catch (error) {
    console.error("Signal polling:", error);
  } finally {
    jindoPolling = false;
  }
}


// End call
async function endJindoCall(sendHangup = true) {
  if (sendHangup && jindoPeer && jindoCallId) {
    try {
      await sendJindoSignal("hangup", {});
    } catch (error) {
      console.error(error);
    }
  }

  if (jindoPeer) {
    jindoPeer.close();
    jindoPeer = null;
  }

  if (jindoStream) {
    jindoStream.getTracks().forEach(track => track.stop());
    jindoStream = null;
  }

  $("jindoCallBox").style.display = "none";
  $("jindoRemoteVideo").srcObject = null;
  $("jindoLocalVideo").srcObject = null;

  jindoCallId = null;
  jindoRemoteReady = false;
  jindoPendingCandidates = [];
}


// Connect existing buttons
$("voiceCallBtn").onclick = () => {
  startJindoCall("audio");
};

$("videoCallBtn").onclick = () => {
  startJindoCall("video");
};


// Start checking for incoming calls
createCallInterface();

setInterval(checkJindoSignals, 1500);