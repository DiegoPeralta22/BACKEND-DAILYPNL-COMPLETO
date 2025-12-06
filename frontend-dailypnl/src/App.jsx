import React, { useState, useEffect, useRef } from 'react';
import {
  ShellBar,
  Page,
  Table,
  TableColumn,
  TableRow,
  TableCell,
  Label,
  Button,
  MessageStrip,
  Select,
  Option,
  Card,
  CardHeader,
  FlexBox,
  FlexBoxAlignItems,
  FlexBoxJustifyContent,
  Icon,
  Text
} from '@ui5/webcomponents-react';

// Iconos
import '@ui5/webcomponents-icons/dist/add.js';
import '@ui5/webcomponents-icons/dist/edit.js';
import '@ui5/webcomponents-icons/dist/delete.js';
import '@ui5/webcomponents-icons/dist/refresh.js';
import '@ui5/webcomponents-icons/dist/table-view.js';
import '@ui5/webcomponents-icons/dist/database.js';

import { dailyPnlService } from './services/api';
// Importamos tu nuevo modal
import DailyPnlModal from './components/DailyPnlModal';

function App() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [dbServer, setDbServer] = useState('mongodb');
  
  // Referencia al modal hijo
  const modalRef = useRef(null);

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const result = await dailyPnlService.getAll(dbServer);
      setData(Array.isArray(result) ? result : []);
    } catch (err) {
      console.error(err);
      setErrorMsg('Error al conectar con el servidor backend.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [dbServer]);

  // Función unificada que recibe los datos DEL modal
  const handleSaveFromModal = async (formData, isEditMode) => {
    try {
      if (isEditMode) {
        await dailyPnlService.updateOne(formData, dbServer);
      } else {
        await dailyPnlService.addOne(formData, dbServer);
      }
      // Cerramos el modal usando la referencia
      modalRef.current.close();
      // Recargamos la tabla
      fetchData();
    } catch (err) {
      alert("Error al guardar: " + err.message);
    }
  };

  const handleDelete = async (item) => {
    if(!confirm(`¿Eliminar registro de ${item.account}?`)) return;
    try {
      await dailyPnlService.deleteHard(item.account, item.date, dbServer);
      fetchData();
    } catch (err) {
      alert("Error al eliminar: " + err.message);
    }
  };

  return (
    <>
      <ShellBar 
        primaryTitle="Daily PNL Manager" 
        secondaryTitle="Cinnalovers Finance"
        logo={<img src="https://sap.github.io/ui5-webcomponents/assets/images/sap-logo-svg.svg" alt="SAP Logo" />}
      />
      
      <div style={{ backgroundColor: '#f5f7fa', minHeight: '100vh', padding: '2rem' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>

          <FlexBox 
            justifyContent={FlexBoxJustifyContent.SpaceBetween} 
            alignItems={FlexBoxAlignItems.Center} 
            style={{ marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}
          >
            <FlexBox alignItems={FlexBoxAlignItems.Center} style={{ gap: '0.5rem', background: 'white', padding: '0.5rem 1rem', borderRadius: '0.5rem', boxShadow: '0 0 2px rgba(0,0,0,0.1)' }}>
              <Icon name="database" style={{ color: '#0a6ed1' }} />
              <Label style={{ fontWeight: 'bold' }}>Fuente:</Label>
              <Select onChange={(e) => setDbServer(e.detail.selectedOption.textContent.toLowerCase())}>
                <Option selected={dbServer === 'mongodb'}>MongoDB</Option>
                <Option selected={dbServer === 'azure'}>Azure</Option>
              </Select>
            </FlexBox>

            <FlexBox style={{ gap: '0.5rem' }}>
              <Button icon="refresh" design="Transparent" onClick={fetchData}>Actualizar</Button>
              {/* Al hacer clic en Nuevo, llamamos al método show() del hijo sin argumentos */}
              <Button icon="add" design="Emphasized" onClick={() => modalRef.current.show(null)}>Nuevo Registro</Button>
            </FlexBox>
          </FlexBox>

          {errorMsg && <MessageStrip design="Negative" style={{ marginBottom: '1rem' }}>{errorMsg}</MessageStrip>}

          <Card header={
            <CardHeader 
              titleText="Movimientos Financieros" 
              subtitleText={`Mostrando ${data.length} registros`}
              avatar={<Icon name="table-view" />}
            />
          }>
            <div style={{ padding: '0 1rem 1rem 1rem' }}>
              <Table
                noDataText="No hay datos disponibles. Verifica tu conexión o crea un registro."
                columns={
                  <>
                    <TableColumn style={{ width: '12rem' }}><Label>Cuenta</Label></TableColumn>
                    <TableColumn><Label>Fecha</Label></TableColumn>
                    <TableColumn><Label>Realized ($)</Label></TableColumn>
                    <TableColumn><Label>Unrealized ($)</Label></TableColumn>
                    <TableColumn style={{ width: '100px', textAlign: 'center' }}><Label>Acciones</Label></TableColumn>
                  </>
                }
              >
                {data.map((row, index) => (
                  <TableRow key={`${row.account}-${index}`}>
                    <TableCell>
                      <Text style={{ fontWeight: 'bold', color: '#333' }}>{row.account}</Text>
                    </TableCell>
                    <TableCell>
                      <Label>{row.date ? new Date(row.date).toLocaleDateString() : 'N/A'}</Label>
                    </TableCell>
                    <TableCell>
                      <Label design={row.realized >= 0 ? "Positive" : "Negative"}>
                        {parseFloat(row.realized).toFixed(2)}
                      </Label>
                    </TableCell>
                    <TableCell>
                      <Label design={row.unrealized >= 0 ? "Positive" : "Negative"}>
                        {parseFloat(row.unrealized).toFixed(2)}
                      </Label>
                    </TableCell>
                    <TableCell>
                      <FlexBox justifyContent={FlexBoxJustifyContent.Center}>
                        {/* Al editar, pasamos la fila completa al método show() */}
                        <Button icon="edit" design="Transparent" onClick={() => modalRef.current.show(row)} />
                        <Button icon="delete" design="Transparent" style={{ color: '#b00' }} onClick={() => handleDelete(row)} />
                      </FlexBox>
                    </TableCell>
                  </TableRow>
                ))}
              </Table>
            </div>
          </Card>

        </div>
      </div>

      {/* Aquí usamos tu nuevo componente Modal */}
      <DailyPnlModal 
        ref={modalRef} 
        onSave={handleSaveFromModal}
        onClose={() => {}} // Opcional, por si quieres hacer algo al cerrar
      />
    </>
  );
}

export default App;