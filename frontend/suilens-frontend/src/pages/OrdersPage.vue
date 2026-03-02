<template>
  <div>
    <h1 class="text-h4 mb-4">Pesanan Saya</h1>
    <p class="text-body-1 mb-6 text-grey-darken-1">
      Lihat dan kelola pesanan penyewaan lensa Anda.
    </p>

    <v-progress-linear v-if="isLoading" indeterminate color="primary" class="mb-4" />

    <v-alert v-if="isError" type="error" class="mb-4">
      Gagal memuat pesanan. Silakan coba lagi.
    </v-alert>

    <v-alert v-if="data && data.length === 0" type="info">
      Belum ada pesanan.
    </v-alert>

    <v-table v-if="data && data.length > 0" hover>
      <thead>
        <tr>
          <th>Order ID</th>
          <th>Lensa</th>
          <th>Pelanggan</th>
          <th>Cabang</th>
          <th>Tanggal</th>
          <th>Total</th>
          <th>Status</th>
          <th>Aksi</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="order in sortedOrders" :key="order.id">
          <td class="text-caption">{{ order.id.substring(0, 8) }}...</td>
          <td>{{ (order.lensSnapshot as any)?.modelName || 'N/A' }}</td>
          <td>{{ order.customerName }}</td>
          <td>
            <v-chip size="small" color="blue-lighten-4" variant="flat">
              {{ order.branchCode }}
            </v-chip>
          </td>
          <td class="text-caption">
            {{ formatDate(order.startDate) }} — {{ formatDate(order.endDate) }}
          </td>
          <td class="font-weight-bold">Rp {{ formatPrice(order.totalPrice) }}</td>
          <td>
            <v-chip
              :color="statusColor(order.status)"
              size="small"
              variant="flat"
            >
              {{ order.status }}
            </v-chip>
          </td>
          <td>
            <v-btn
              v-if="order.status !== 'cancelled' && order.status !== 'returned'"
              color="error"
              size="small"
              variant="text"
              :loading="cancellingId === order.id"
              @click="handleCancel(order.id)"
            >
              Batalkan
            </v-btn>
          </td>
        </tr>
      </tbody>
    </v-table>

    <v-snackbar v-model="snackbar" :color="snackbarColor" timeout="3000">
      {{ snackbarText }}
    </v-snackbar>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useOrders, useCancelOrder } from '../composables/useOrders';

const { data, isLoading, isError } = useOrders();
const cancelMutation = useCancelOrder();
const cancellingId = ref('');

const snackbar = ref(false);
const snackbarText = ref('');
const snackbarColor = ref('success');

const sortedOrders = computed(() => {
  if (!data.value) return [];
  return [...data.value].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
});

function statusColor(status: string): string {
  const map: Record<string, string> = {
    pending: 'orange',
    confirmed: 'blue',
    active: 'green',
    returned: 'grey',
    cancelled: 'red',
  };
  return map[status] || 'grey';
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('id-ID', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatPrice(price: string): string {
  return parseInt(price).toLocaleString('id-ID');
}

async function handleCancel(orderId: string) {
  cancellingId.value = orderId;
  try {
    await cancelMutation.mutateAsync(orderId);
    snackbarText.value = 'Pesanan berhasil dibatalkan';
    snackbarColor.value = 'success';
    snackbar.value = true;
  } catch (error: any) {
    snackbarText.value = error.message || 'Gagal membatalkan pesanan';
    snackbarColor.value = 'error';
    snackbar.value = true;
  } finally {
    cancellingId.value = '';
  }
}
</script>
