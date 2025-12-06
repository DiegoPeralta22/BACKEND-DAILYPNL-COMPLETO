import React, { useState, useEffect, useImperativeHandle, forwardRef, useRef } from 'react';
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
  
  // Estado interno del formulario
  const [formState, setFormState] = useState({
    account: '',
    date: '',
    realized: 0,
    unrealized: 0
  });
  
  const [isEditMode, setIsEditMode] = useState(false);

  // Exponemos métodos al padre (App.jsx) para controlar el modal
  useImperativeHandle(ref, () => ({
    show: (item = null) => {
      if (item) {
        setIsEditMode(true);
        // Formatear fecha si viene con hora (YYYY-MM-DD)
        let dateVal = item.date;
        if(item.date && item.date.includes('T')) dateVal = item.date.split('T')[0];
        
        setFormState({
          account: item.account,
          date: dateVal,
          realized: item.realized,
          unrealized: item.unrealized
        });
      } else {
        setIsEditMode(false);
        setFormState({ account: '', date: '', realized: 0, unrealized: 0 });
      }
      dialogRef.current.show();
    },
    close: () => {
      dialogRef.current.close();
    }
  }));

  // Manejo de inputs normales
  const handleInputChange = (e) => {
    const { name, value } = e.target;

    // VALIDACIÓN: Solo Alfanuméricos y guiones para la cuenta
    if (name === 'account') {
      const regex = /^[a-zA-Z0-9-]*$/;
      if (!regex.test(value)) return; 
    }

    setFormState(prev => ({ ...prev, [name]: value }));
  };

  // Manejo del DatePicker
  const handleDateChange = (e) => {
    setFormState(prev => ({ ...prev, date: e.target.value }));
  };

  // Envío del formulario
  const handleSubmit = () => {
    // Validaciones básicas
    if (!formState.account || !formState.date) {
      alert("Por favor completa la Cuenta y la Fecha");
      return;
    }
    
    // Devolvemos los datos al padre junto con el modo (crear o editar)
    onSave(formState, isEditMode);
  };

  return (
    <Dialog ref={dialogRef} headerText={isEditMode ? "Editar Registro" : "Crear Nuevo Registro"}>
      <div style={{ width: '400px', maxWidth: '100%', padding: '1rem' }}>
        <Form>
          <FormItem label="Cuenta (ID)">
            <Input 
              name="account" 
              value={formState.account} 
              onInput={handleInputChange} 
              disabled={isEditMode} 
              placeholder="Ej. PORTFOLIO-01" 
            />
          </FormItem>

          <FormItem label="Fecha de Registro">
            <DatePicker 
              value={formState.date} 
              onChange={handleDateChange} 
              formatPattern="yyyy-MM-dd" 
              disabled={isEditMode}
              style={{ width: '100%' }}
            />
          </FormItem>

          <FormItem label="Monto Realized">
            <Input 
              name="realized" 
              type="Number" 
              value={formState.realized} 
              onInput={handleInputChange} 
            />
          </FormItem>

          <FormItem label="Monto Unrealized">
            <Input 
              name="unrealized" 
              type="Number" 
              value={formState.unrealized} 
              onInput={handleInputChange} 
            />
          </FormItem>
        </Form>
      </div>
      <Bar slot="footer" design="Footer">
        <Button design="Emphasized" onClick={handleSubmit} slot="endContent">Guardar Cambios</Button>
        <Button design="Transparent" onClick={() => { onClose(); dialogRef.current.close(); }} slot="endContent">Cancelar</Button>
      </Bar>
    </Dialog>
  );
});

export default DailyPnlModal;