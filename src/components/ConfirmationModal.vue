<template>
  <Teleport to="body">
    <dialog
      v-if="modelValue"
      ref="dialog"
      class="modal-container"
      @cancel.prevent="onCancel"
      @mousedown="onMousedown"
      @mouseup="onMouseup"
    >
      <div class="modal-content">
        <div class="modal__content"><slot /></div>
        <div class="modal__action">
          <button @click="visible = false">
            <slot name="cancel">Cancel</slot>
          </button>
          <button v-if="canConfirm" ref="confirmButton" @click="confirm">
            <slot name="confirm">Confirm</slot>
          </button>
        </div>
      </div>
    </dialog>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";

const props = withDefaults(
  defineProps<{
    modelValue: boolean;
    clickToClose?: boolean;
    escToClose?: boolean;
    canConfirm?: boolean;
  }>(),
  {
    clickToClose: true,
    escToClose: true,
    canConfirm: true,
  },
);

const emit = defineEmits<{
  (e: "update:modelValue", value: boolean): void;
  (e: "cancel"): void;
  (e: "confirm"): void;
}>();

const confirmed = ref(false);
const confirmButton = ref<HTMLButtonElement>();
const dialog = ref<HTMLDialogElement>();
const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit("update:modelValue", value),
});

let wasOpen = false;
let savedBodyOverflow = "";
let pressedOnBackdrop = false;

onMounted(() => {
  if (props.modelValue) {
    openModal();
  }
});

watch(
  () => props.modelValue,
  (open) => (open ? openModal() : closeModal()),
  { flush: "post" },
);

onBeforeUnmount(() => {
  if (wasOpen) {
    wasOpen = false;
    document.body.style.overflow = savedBodyOverflow;
  }
});

function openModal() {
  if (wasOpen) {
    return;
  }
  wasOpen = true;
  savedBodyOverflow = document.body.style.overflow;
  document.body.style.overflow = "hidden";
  dialog.value?.showModal();
  (confirmButton.value ?? dialog.value)?.focus({
    focusVisible: true,
  } as FocusOptions);
}

function closeModal() {
  if (!wasOpen) {
    return;
  }
  wasOpen = false;
  document.body.style.overflow = savedBodyOverflow;
  dialog.value?.close();
  beforeClose();
}

function beforeClose() {
  if (confirmed.value) {
    emit("confirm");
  } else {
    emit("cancel");
  }
  confirmed.value = false;
}

function onCancel() {
  if (props.escToClose) {
    visible.value = false;
    closeModal();
  }
}

function onMousedown(event: MouseEvent) {
  pressedOnBackdrop = event.target === event.currentTarget;
}

function onMouseup(event: MouseEvent) {
  const releasedOnBackdrop = event.target === event.currentTarget;
  if (pressedOnBackdrop && releasedOnBackdrop && props.clickToClose) {
    visible.value = false;
    closeModal();
  }
  pressedOnBackdrop = false;
}

function confirm() {
  confirmed.value = true;
  visible.value = false;
}
</script>

<style scoped>
dialog.modal-container {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  display: flex;
  justify-content: center;
  align-items: center;
}

dialog.modal-container:not([open]) {
  display: none;
}

dialog.modal-container::backdrop {
  background: rgba(0, 0, 0, 0.5);
}

.modal-content {
  position: relative;
  display: flex;
  flex-direction: column;
  max-height: 90%;
  margin: 0 1rem;
  padding: 1rem;
  border: 1px solid var(--color-border);
  border-radius: 0.25rem;
  background: var(--color-background);
}

.modal__content {
  flex-grow: 1;
  overflow-y: auto;
}

.modal__action {
  display: flex;
  justify-content: center;
  align-items: center;
  flex-shrink: 0;
  padding: 1rem 0 0;
  gap: 1em;
}
</style>
