<template>
  <div>
    <h1 class="text-h4 mb-4">Katalog Lensa</h1>
    <p class="text-body-1 mb-6 text-grey-darken-1">
      Jelajahi koleksi lensa premium kami untuk disewa.
    </p>

    <v-progress-linear v-if="isLoading" indeterminate color="primary" class="mb-4" />

    <v-alert v-if="isError" type="error" class="mb-4">
      Gagal memuat katalog lensa. Silakan coba lagi.
    </v-alert>

    <v-row v-if="data">
      <v-col v-for="lens in data" :key="lens.id" cols="12" md="6" lg="4">
        <LensCard :lens="lens" @rent="openRentDialog(lens)" />
      </v-col>
    </v-row>

    <v-alert v-if="data && data.length === 0" type="info">
      Belum ada lensa dalam katalog.
    </v-alert>

    <!-- Rent Dialog -->
    <v-dialog v-model="rentDialog" max-width="600">
      <v-card>
        <v-card-title class="text-h5">
          <v-icon class="mr-2">mdi-cart</v-icon>
          Sewa Lensa
        </v-card-title>
        <v-card-subtitle v-if="selectedLens">
          {{ selectedLens.manufacturerName }} {{ selectedLens.modelName }}
        </v-card-subtitle>
        <v-card-text>
          <!-- Branch stock info -->
          <div v-if="selectedLens" class="mb-4">
            <p class="text-subtitle-2 mb-2">Ketersediaan stok per cabang:</p>
            <v-progress-linear v-if="inventoryLoading" indeterminate color="secondary" class="mb-2" />
            <div v-else-if="inventoryData">
              <v-chip
                v-for="inv in inventoryData"
                :key="inv.branchCode"
                :color="inv.availableQuantity > 0 ? 'success' : 'error'"
                variant="tonal"
                class="mr-2 mb-2"
                size="small"
              >
                {{ inv.branch?.name || inv.branchCode }}:
                {{ inv.availableQuantity }} unit
              </v-chip>
            </div>
          </div>

          <v-form ref="form" v-model="formValid">
            <v-text-field
              v-model="orderForm.customerName"
              label="Nama Pelanggan"
              :rules="[rules.required]"
              prepend-icon="mdi-account"
              class="mb-2"
            />
            <v-text-field
              v-model="orderForm.customerEmail"
              label="Email Pelanggan"
              :rules="[rules.required, rules.email]"
              prepend-icon="mdi-email"
              class="mb-2"
            />
            <v-select
              v-model="orderForm.branchCode"
              :items="branchOptions"
              item-title="text"
              item-value="value"
              label="Pilih Cabang"
              :rules="[rules.required]"
              prepend-icon="mdi-store"
              class="mb-2"
              :disabled="!inventoryData || inventoryData.length === 0"
            />
            <v-text-field
              v-model="orderForm.startDate"
              label="Tanggal Mulai"
              type="date"
              :rules="[rules.required]"
              prepend-icon="mdi-calendar-start"
              class="mb-2"
            />
            <v-text-field
              v-model="orderForm.endDate"
              label="Tanggal Selesai"
              type="date"
              :rules="[rules.required]"
              prepend-icon="mdi-calendar-end"
              class="mb-2"
            />
          </v-form>

          <v-alert v-if="orderError" type="error" class="mt-2" closable @click:close="orderError = ''">
            {{ orderError }}
          </v-alert>
          <v-alert v-if="orderSuccess" type="success" class="mt-2" closable @click:close="orderSuccess = ''">
            {{ orderSuccess }}
          </v-alert>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="rentDialog = false">Batal</v-btn>
          <v-btn
            color="primary"
            variant="elevated"
            :loading="createOrderMutation.isPending.value"
            :disabled="!formValid || !selectedBranchHasStock"
            @click="submitOrder"
          >
            Pesan Sekarang
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useLenses, type Lens } from '../composables/useLenses';
import { useCreateOrder } from '../composables/useOrders';
import { useInventory } from '../composables/useInventory';
import LensCard from '../components/LensCard.vue';

const { data, isLoading, isError } = useLenses();

const rentDialog = ref(false);
const selectedLens = ref<Lens | null>(null);
const formValid = ref(false);
const orderError = ref('');
const orderSuccess = ref('');

const orderForm = ref({
  customerName: '',
  customerEmail: '',
  branchCode: '',
  startDate: '',
  endDate: '',
});

const selectedLensId = computed(() => selectedLens.value?.id || '');

const {
  data: inventoryData,
  isLoading: inventoryLoading,
} = useInventory(() => selectedLensId.value);

const branchOptions = computed(() => {
  if (!inventoryData.value) return [];
  return inventoryData.value.map((inv) => ({
    text: `${inv.branch?.name || inv.branchCode} (${inv.availableQuantity} tersedia)`,
    value: inv.branchCode,
    disabled: inv.availableQuantity <= 0,
  }));
});

const selectedBranchHasStock = computed(() => {
  if (!orderForm.value.branchCode || !inventoryData.value) return false;
  const branch = inventoryData.value.find((inv) => inv.branchCode === orderForm.value.branchCode);
  return branch ? branch.availableQuantity > 0 : false;
});

const createOrderMutation = useCreateOrder();

const rules = {
  required: (v: string) => !!v || 'Field ini wajib diisi',
  email: (v: string) => /.+@.+\..+/.test(v) || 'Email tidak valid',
};

function openRentDialog(lens: Lens) {
  selectedLens.value = lens;
  orderError.value = '';
  orderSuccess.value = '';
  orderForm.value = {
    customerName: '',
    customerEmail: '',
    branchCode: '',
    startDate: '',
    endDate: '',
  };
  rentDialog.value = true;
}

async function submitOrder() {
  if (!selectedLens.value) return;
  orderError.value = '';
  orderSuccess.value = '';

  try {
    await createOrderMutation.mutateAsync({
      customerName: orderForm.value.customerName,
      customerEmail: orderForm.value.customerEmail,
      lensId: selectedLens.value.id,
      branchCode: orderForm.value.branchCode,
      startDate: orderForm.value.startDate,
      endDate: orderForm.value.endDate,
    });
    orderSuccess.value = 'Pesanan berhasil dibuat!';
    setTimeout(() => {
      rentDialog.value = false;
    }, 1500);
  } catch (error: any) {
    orderError.value = error.message || 'Gagal membuat pesanan';
  }
}
</script>
