import axios from 'axios';

const api = axios.create({
  baseURL: 'http://127.0.0.1:8000',
  headers: {
    'Content-Type': 'application/json',
  },
});

export const authAPI = {
  login: (username, password) => api.post('/auth/login', { username, password }),
  createUser: (data) => api.post('/users', data),
  deactivateUser: (userId) => api.patch(`/users/${userId}/deactivate`),
    getUsers: () => api.get('/users'),

};

export const sessionAPI = {
  open: (cash_register_id, user_id, opening_balance) =>
    api.post('/sessions/open', { cash_register_id, user_id, opening_balance }),
  close: (sessionId, closing_balance) =>
    api.post(`/sessions/${sessionId}/close`, { closing_balance }),
};

export const menuAPI = {
  getAll: () => api.get('/menu'),
  create: (data) => api.post('/menu', data),
  update: (productId, data) => api.patch(`/menu/${productId}`, data),
    getRecipes: (productId) => api.get(`/menu/${productId}/recipes`),
updateRecipes: (productId, recipes) => api.put(`/menu/${productId}/recipes`, recipes),

};

export const orderAPI = {
  create: (data) => api.post('/orders', data),
};

export const warehouseAPI = {
  getIngredients: () => api.get('/ingredients'),
  restock: (ingredientId, manager_user_id, added_amount) =>
    api.patch(`/ingredients/${ingredientId}/restock`, { manager_user_id, added_amount }),
};

export const reportsAPI = {
  getDaily: (date) => api.get('/reports/daily', { params: date ? { report_date: date } : {} }),
  getVat: (date) => api.get('/reports/vat', { params: date ? { report_date: date } : {} }),
};


export default api;
