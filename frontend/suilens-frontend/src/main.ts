import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { VueQueryPlugin } from '@tanstack/vue-query';
import App from './App.vue';
import { vuetify } from './plugins/vuetify';
import { router } from './router';

const app = createApp(App);
app.use(createPinia());
app.use(VueQueryPlugin);
app.use(vuetify);
app.use(router);
app.mount('#app');
