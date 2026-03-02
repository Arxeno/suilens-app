<template>
  <v-card class="mx-auto" elevation="3" hover>
    <v-card-title class="text-h6">
      {{ lens.modelName }}
    </v-card-title>
    <v-card-subtitle>
      {{ lens.manufacturerName }} &bull; {{ lens.mountType }}
    </v-card-subtitle>
    <v-card-text>
      <p v-if="lens.description" class="text-body-2 mb-3">{{ lens.description }}</p>

      <v-chip-group>
        <v-chip size="small" color="blue-lighten-4" variant="flat">
          <v-icon start size="small">mdi-arrow-expand-horizontal</v-icon>
          {{ lens.minFocalLength === lens.maxFocalLength ? `${lens.minFocalLength}mm` : `${lens.minFocalLength}-${lens.maxFocalLength}mm` }}
        </v-chip>
        <v-chip size="small" color="amber-lighten-4" variant="flat">
          <v-icon start size="small">mdi-circle-outline</v-icon>
          f/{{ lens.maxAperture }}
        </v-chip>
      </v-chip-group>

      <v-divider class="my-3" />

      <div class="d-flex justify-space-between align-center">
        <div>
          <span class="text-body-2 text-grey">Per hari:</span>
          <span class="text-subtitle-1 font-weight-bold ml-1">Rp {{ formatPrice(lens.dayPrice) }}</span>
        </div>
        <div>
          <span class="text-body-2 text-grey">Weekend:</span>
          <span class="text-subtitle-1 font-weight-bold ml-1">Rp {{ formatPrice(lens.weekendPrice) }}</span>
        </div>
      </div>

      <!-- Branch stock display -->
      <div class="mt-3">
        <p class="text-caption text-grey-darken-1 mb-1">Stok per cabang:</p>
        <v-progress-linear v-if="inventoryLoading" indeterminate color="secondary" height="2" />
        <div v-else-if="inventoryData && inventoryData.length > 0">
          <v-chip
            v-for="inv in inventoryData"
            :key="inv.branchCode"
            :color="inv.availableQuantity > 0 ? 'green' : 'red'"
            variant="tonal"
            size="x-small"
            class="mr-1 mb-1"
          >
            {{ getBranchShortName(inv.branchCode) }}: {{ inv.availableQuantity }}
          </v-chip>
        </div>
        <span v-else class="text-caption text-grey">Tidak tersedia</span>
      </div>
    </v-card-text>
    <v-card-actions>
      <v-spacer />
      <v-btn
        color="primary"
        variant="elevated"
        prepend-icon="mdi-cart-plus"
        :disabled="!hasAnyStock"
        @click="$emit('rent')"
      >
        Sewa
      </v-btn>
    </v-card-actions>
  </v-card>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { Lens } from '../composables/useLenses';
import { useInventory } from '../composables/useInventory';

const props = defineProps<{
  lens: Lens;
}>();

defineEmits<{
  rent: [];
}>();

const { data: inventoryData, isLoading: inventoryLoading } = useInventory(() => props.lens.id);

const hasAnyStock = computed(() => {
  if (!inventoryData.value) return false;
  return inventoryData.value.some((inv) => inv.availableQuantity > 0);
});

function formatPrice(price: string): string {
  return parseInt(price).toLocaleString('id-ID');
}

function getBranchShortName(code: string): string {
  const map: Record<string, string> = {
    'KB-JKT-S': 'Kebayoran',
    'KB-JKT-E': 'Jatinegara',
    'KB-JKT-N': 'Klp. Gading',
  };
  return map[code] || code;
}
</script>
