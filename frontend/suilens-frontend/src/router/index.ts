import { createRouter, createWebHistory } from 'vue-router';
import CatalogPage from '../pages/CatalogPage.vue';
import OrdersPage from '../pages/OrdersPage.vue';

const routes = [
  { path: '/', name: 'Catalog', component: CatalogPage },
  { path: '/orders', name: 'Orders', component: OrdersPage },
];

export const router = createRouter({
  history: createWebHistory(),
  routes,
});
