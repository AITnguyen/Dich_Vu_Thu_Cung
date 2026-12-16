const axios = require("axios");

const kcHttp = axios.create({ timeout: 10000 });

function config() {
  const url = String(process.env.KEYCLOAK_URL || "").replace(/\/+$/, "");
  const realm = process.env.KEYCLOAK_REALM;
  const clientId = process.env.KEYCLOAK_CLIENT_ID;
  const clientSecret = process.env.KEYCLOAK_CLIENT_SECRET;

  if (!url || !realm || !clientId || !clientSecret) {
    throw new Error(
      "Thiếu KEYCLOAK_URL, KEYCLOAK_REALM, KEYCLOAK_CLIENT_ID hoặc KEYCLOAK_CLIENT_SECRET",
    );
  }

  return { url, realm, clientId, clientSecret };
}

function realmUrl() {
  const value = config();
  return value.url + "/realms/" + encodeURIComponent(value.realm);
}

function adminUrl() {
  const value = config();
  return value.url + "/admin/realms/" + encodeURIComponent(value.realm);
}

async function postForm(url, values) {
  const response = await kcHttp.post(url, new URLSearchParams(values), {
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });
  return response.data;
}

let cachedAdminToken = "";
let cachedAdminTokenExp = 0;

async function getAdminToken() {
  const now = Date.now();
  if (cachedAdminToken && now < cachedAdminTokenExp) {
    return cachedAdminToken;
  }

  const value = config();
  const data = await postForm(realmUrl() + "/protocol/openid-connect/token", {
    grant_type: "client_credentials",
    client_id: value.clientId,
    client_secret: value.clientSecret,
  });

  cachedAdminToken = data.access_token;
  const expiresInSec = Math.max(Number(data.expires_in || 60) - 30, 10);
  cachedAdminTokenExp = now + expiresInSec * 1000;
  return cachedAdminToken;
}

async function adminHeaders() {
  return { Authorization: "Bearer " + (await getAdminToken()) };
}

module.exports.login = async (email, password) => {
  const value = config();
  return postForm(realmUrl() + "/protocol/openid-connect/token", {
    grant_type: "password",
    client_id: value.clientId,
    client_secret: value.clientSecret,
    username: email,
    password,
    scope: "openid",
  });
};

module.exports.statusToken = async (accessToken) => {
  const value = config();
  const introspected = await postForm(
    realmUrl() + "/protocol/openid-connect/token/introspect",
    {
      client_id: value.clientId,
      client_secret: value.clientSecret,
      token: accessToken,
      token_type_hint: "access_token",
    },
  );
  if (introspected && introspected.active && introspected.sub) {
    return introspected;
  }

  // Fallback sang OIDC userinfo trên Keycloak 26.8+ khi token/introspect trả về active=false do khác audience
  try {
    const response = await kcHttp.get(
      realmUrl() + "/protocol/openid-connect/userinfo",
      {
        headers: { Authorization: "Bearer " + accessToken },
      },
    );
    if (response.data && response.data.sub) {
      return Object.assign({}, response.data, { active: true });
    }
  } catch {}

  return introspected || { active: false };
};

module.exports.refreshToken = async (refreshToken) => {
  const value = config();
  return postForm(realmUrl() + "/protocol/openid-connect/token", {
    grant_type: "refresh_token",
    client_id: value.clientId,
    client_secret: value.clientSecret,
    refresh_token: refreshToken,
  });
};

module.exports.logout = async (refreshToken) => {
  const value = config();
  return postForm(realmUrl() + "/protocol/openid-connect/logout", {
    client_id: value.clientId,
    client_secret: value.clientSecret,
    refresh_token: refreshToken,
  });
};

module.exports.checkUsername = async (email) => {
  const response = await kcHttp.get(adminUrl() + "/users", {
    params: { username: email, exact: true },
    headers: await adminHeaders(),
  });
  return response.data || [];
};

module.exports.getRealmRoles = async (userId) => {
  const response = await kcHttp.get(
    adminUrl() +
      "/users/" +
      encodeURIComponent(userId) +
      "/role-mappings/realm",
    { headers: await adminHeaders() },
  );
  return response.data || [];
};

module.exports.setRole = async (userId, roleName) => {
  const roleResponse = await kcHttp.get(
    adminUrl() + "/roles/" + encodeURIComponent(roleName),
    { headers: await adminHeaders() },
  );

  await kcHttp.post(
    adminUrl() +
      "/users/" +
      encodeURIComponent(userId) +
      "/role-mappings/realm",
    [roleResponse.data],
    {
      headers: Object.assign(await adminHeaders(), {
        "Content-Type": "application/json",
      }),
    },
  );
};

module.exports.createUser = async (data, roleName) => {
  const fullName = String(data.name || "").trim() || data.email;
  const parts = fullName.split(/\s+/).filter(Boolean);
  const firstName = parts.length > 1 ? parts.slice(0, -1).join(" ") : fullName;
  const lastName = parts.length > 1 ? parts[parts.length - 1] : fullName;

  const response = await kcHttp.post(
    adminUrl() + "/users",
    {
      username: data.email,
      email: data.email,
      firstName,
      lastName,
      enabled: true,
      emailVerified: true,
      requiredActions: [],
      credentials: [
        { type: "password", value: data.password, temporary: false },
      ],
    },
    {
      headers: Object.assign(await adminHeaders(), {
        "Content-Type": "application/json",
      }),
    },
  );

  let userId = "";
  const location = response.headers.location;
  if (location) userId = location.split("/").pop();

  if (!userId) {
    const users = await module.exports.checkUsername(data.email);
    userId = users[0] && users[0].id;
  }

  if (!userId) throw new Error("Keycloak không trả về ID tài khoản mới");

  try {
    await module.exports.setRole(userId, roleName);
  } catch (error) {
    await module.exports.deleteUser(userId).catch(() => {});
    throw error;
  }

  return userId;
};

module.exports.resetPassword = async (userId, newPassword) => {
  await kcHttp.put(
    adminUrl() + "/users/" + encodeURIComponent(userId) + "/reset-password",
    { type: "password", value: newPassword, temporary: false },
    {
      headers: Object.assign(await adminHeaders(), {
        "Content-Type": "application/json",
      }),
    },
  );
};

module.exports.logoutUserSessions = async (userId) => {
  await kcHttp.post(
    adminUrl() + "/users/" + encodeURIComponent(userId) + "/logout",
    {},
    { headers: await adminHeaders() },
  );
};

module.exports.deleteUser = async (userId) => {
  await kcHttp.delete(adminUrl() + "/users/" + encodeURIComponent(userId), {
    headers: await adminHeaders(),
  });
};

module.exports.changeStatus = async (userId, enabled) => {
  if (!userId) return;
  await kcHttp.put(
    adminUrl() + "/users/" + encodeURIComponent(userId),
    { enabled: Boolean(enabled) },
    {
      headers: Object.assign(await adminHeaders(), {
        "Content-Type": "application/json",
      }),
    },
  );
};
