<template>
  <v-app>
    <v-app-bar color="primary" dark>
      <v-app-bar-title>
        <v-icon class="mr-2">mdi-camera-iris</v-icon>
        SuiLens
      </v-app-bar-title>
      <v-spacer />
      <v-btn variant="text" to="/" prepend-icon="mdi-camera">Katalog</v-btn>
      <v-btn variant="text" to="/orders" prepend-icon="mdi-clipboard-list">Pesanan</v-btn>
    </v-app-bar>

    <v-main>
      <v-container>
        <router-view />
      </v-container>
    </v-main>

    <v-footer app color="grey-lighten-4" class="text-center">
      <v-col class="text-body-2">
        &copy; {{ new Date().getFullYear() }} CV Studio Komet Biru — SuiLens Platform
      </v-col>
    </v-footer>
  </v-app>
</template>

<script setup lang="ts">
</script>
