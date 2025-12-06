// ARCHIVO: ./components/DailyPnlModal.jsx

import React, { useState, useImperativeHandle, forwardRef, useRef } from 'react';
import {
  Dialog,
  Button,
  Input,
  Form,
  FormItem,
  Bar,
  DatePicker
} from '@ui5/webcomponents-react';

const DailyPnlModal = forwardRef(({ onSave, onClose }, ref) => {
  const dialogRef = useRef(null);
  
  const [formState, setFormState] = useState({
    account: '',
    date: '',
    realized: 0,
    unrealized: 0
  });
  
  const [isEditMode, setIsEditMode] = useState(false);
  // Llaves originales
  const [originalKeys, setOriginalKeys] = useState({ account: '', date: '' });

  useImperativeHandle(ref, () => ({
    show: (item = null) => {
      if (item) {
        setIsEditMode(true);
        let dateVal = item.date;
        // 🎯 CORRECCIÓN: Aseguramos el formato YYYY-MM-DD para el DatePicker
        if (item.date && String(item.date).includes('T')) {
          dateVal = String(item.date).split('T')[0];   
        }

        setOriginalKeys({
          account: item.account || '',
          date: dateVal || ''
        });
        
        setFormState({
          account: item.account || '',
          date: dateVal || '', // <--- Aquí va la fecha ISO limpia
          realized: item.realized ?? 0,
          unrealized: item.unrealized ?? 0
        });
      } else {
        setIsEditMode(false);
        setOriginalKeys({ account: '', date: '' });
        // 🎯 CORRECCIÓN: Usamos vacío para que no muestre 0s en campos numéricos
        setFormState({ account: '', date: '', realized: '', unrealized: '' });
      }
      dialogRef.current?.show();
    },
    close: () => {
      dialogRef.current?.close();
    }
  }));

  // 🔒 Bloquear teclas NO alfanuméricas
  const handleAccountKeyDown = (e) => {
    // ... (Lógica sin cambios) ...
    const allowedControlKeys = [
      'Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
      'Tab', 'Home', 'End'
    ];
    if (e.ctrlKey || e.metaKey) return;
    if (allowedControlKeys.includes(e.key)) return;
    if (/^[a-zA-Z0-9]$/.test(e.key)) return;
    e.preventDefault();
  };

  // Limpiar pegado / input programático
  const handleAccountChange = (e) => {
    let rawVal = e.target?.value ?? e.detail?.value ?? '';

    rawVal = rawVal.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const cleanVal = rawVal.toUpperCase().replace(/[^A-Z0-9]/g, '');

    e.target.value = cleanVal;
    setFormState(prev => ({ ...prev, account: cleanVal }));
  };

  const handleAmountChange = (e) => {
    const { name, value } = e.target;
    setFormState(prev => ({ ...prev, [name]: value }));
  };

  const handleDateChange = (e) => {
    // 🎯 CORRECCIÓN: El DatePicker de UI5 devuelve la fecha en el formato formatPattern="yyyy-MM-dd"
    // Usamos e.detail.value para obtener el valor limpio.
    const value = e.detail?.value ?? ''; 
    setFormState(prev => ({ ...prev, date: value }));
  };

  const handleSubmit = () => {
    if (!formState.account || !formState.date) {
      alert("Por favor completa la Cuenta y la Fecha");
      return;
    }

    const payload = {
      ...formState
    };

    if (isEditMode) {
      payload.originalAccount = originalKeys.account;
      payload.originalDate = originalKeys.date;
    }

    onSave(payload, isEditMode);
  };

  return (
    <Dialog
      ref={dialogRef}
      headerText={isEditMode ? "Editar Registro" : "Crear Nuevo Registro"}
    >
      <div style={{ width: '400px', maxWidth: '100%', padding: '1rem' }}>
        <Form>
          <FormItem label="Cuenta (ID)">
            <Input
              name="account"
              value={formState.account}
              onKeyDown={handleAccountKeyDown}
              onInput={handleAccountChange}
              onChange={handleAccountChange}
              placeholder="Ej. PORTFOLIO01 (Solo letras y números)"
              maxlength={30}
              // ✅ Habilitado para editar
            />
          </FormItem>

          <FormItem label="Fecha de Registro">
            <DatePicker
              value={formState.date} // <--- USA EL ESTADO ISO LIMPIO
              onChange={handleDateChange} // <--- MANEJADOR SIMPLE
              formatPattern="yyyy-MM-dd" // <--- FORMATO PARA UI5
              style={{ width: '100%' }}
              // ✅ Habilitado para editar
            />
          </FormItem>

          <FormItem label="Monto Realized">
            <Input
              name="realized"
              type="Number"
              value={formState.realized}
              onInput={handleAmountChange}
            />
          </FormItem>

          <FormItem label="Monto Unrealized">
            <Input
              name="unrealized"
              type="Number"
              value={formState.unrealized}
              onInput={handleAmountChange}
            />
          </FormItem>
        </Form>
      </div>

      <Bar slot="footer" design="Footer">
        <Button
          design="Emphasized"
          onClick={handleSubmit}
          slot="endContent"
        >
          Guardar Cambios
        </Button>
        <Button
          design="Transparent"
          onClick={() => {
            onClose();
            dialogRef.current?.close();
          }}
          slot="endContent"
        >
          Cancelar
        </Button>
      </Bar>
    </Dialog>
  );
});

export default DailyPnlModal;