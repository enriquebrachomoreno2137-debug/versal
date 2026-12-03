export const getStorage = (key, initialValue) => {
  try {
    const item = window.localStorage.getItem(key);
    return item ? JSON.parse(item) : initialValue;
  } catch {
    return initialValue;
  }
};

export const setStorage = (key, value) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
};

export const removeStorage = (key) => {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore
  }
};

export const orgKey = (orgType, orgId, key) => `versal_${orgType}_${orgId}_${key}`;
