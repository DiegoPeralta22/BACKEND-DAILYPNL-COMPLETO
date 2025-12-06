// ARCHIVO: App.jsx

import React, { useState, useEffect, useRef } from 'react';
import {
  ShellBar,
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
  FlexBox,
  FlexBoxAlignItems,
  FlexBoxJustifyContent,
  Icon,
  Text,
  TableMode,
  Input,
  DatePicker
} from '@ui5/webcomponents-react';

// Iconos
import '@ui5/webcomponents-icons/dist/add.js';
import '@ui5/webcomponents-icons/dist/edit.js';
import '@ui5/webcomponents-icons/dist/delete.js';
import '@ui5/webcomponents-icons/dist/refresh.js';
import '@ui5/webcomponents-icons/dist/table-view.js';
import '@ui5/webcomponents-icons/dist/database.js';
import '@ui5/webcomponents-icons/dist/accept.js';
import '@ui5/webcomponents-icons/dist/decline.js';
import '@ui5/webcomponents-icons/dist/signature.js';
import '@ui5/webcomponents-icons/dist/search.js';

import { dailyPnlService } from './services/api';
import DailyPnlModal from './components/DailyPnlModal';

// ================== HELPERS DE FECHA ==================

/** Normaliza cualquier valor de fecha a "YYYY-MM-DD" */
const normalizeIsoDate = (value) => {
  if (!value) return '';
  const s = String(value);

  if (s.includes('-')) {
    const main = s.split('T')[0];
    const parts = main.split('-');
    if (parts[0].length === 4) {
      return main;
    }
  }

  if (s.includes('/')) {
    const [dd, mm, yyyy] = s.split('/');
    if (dd && mm && yyyy) {
      return `${yyyy.padStart(4, '0')}-${mm.padStart(2, '0')}-${dd.padStart(
        2,
        '0'
      )}`;
    }
  }

  return s;
};

/** "YYYY-MM-DD" -> "DD/MM/YYYY" */
const toDisplayDate = (isoDate) => {
  if (!isoDate) return '';
  const iso = normalizeIsoDate(isoDate);
  const [yyyy, mm, dd] = iso.split('-');
  if (!yyyy || !mm || !dd) return '';
  return `${dd}/${mm}/${yyyy}`;
};

/** Revisa duplicados en una lista arbitraria (PK = account+date) */
const existsDuplicatePkInList = (account, date, list, excludeKey = null) => {
  const wantedKey = `${String(account).toUpperCase()}_${normalizeIsoDate(
    date
  )}`;

  return list.some((row) => {
    if (!row) return false;
    const rowKey = `${String(row.account).toUpperCase()}_${normalizeIsoDate(
      row.date
    )}`;
    if (excludeKey && rowKey === excludeKey) return false; // excluimos el que estamos editando
    return rowKey === wantedKey;
  });
};

function App() {
  const [data, setData] = useState([]);
  const [filteredData, setFilteredData] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(''); // Errores de Conexión/Backend
  const [duplicateError, setDuplicateError] = useState(''); // 🎯 NUEVO: Error de Duplicado PK
  const [dbServer, setDbServer] = useState('mongodb');

  // Estado de selección
  const [selectedRows, setSelectedRows] = useState([]);

  // Estados Inline Edit
  const [editingRowKey, setEditingRowKey] = useState(null);
  const [inlineFormData, setInlineFormData] = useState({});

  const modalRef = useRef(null);

  const getRowKey = (row) =>
    `${String(row.account).toUpperCase()}_${normalizeIsoDate(row.date)}`;

  // =============== FILTRO UNIVERSAL =================

  const filterData = (term, sourceData) => {
    const arr = Array.isArray(sourceData) ? sourceData : [];
    if (!term) return arr;

    const lower = term.toLowerCase();

    return arr.filter((row) => {
      const account = (row.account || '').toString().toLowerCase();
      const realizedStr = String(row.realized ?? '');
      const unrealizedStr = String(row.unrealized ?? '');
      const iso = normalizeIsoDate(row.date);
      const display = toDisplayDate(row.date);

      return (
        account.includes(lower) ||
        realizedStr.toLowerCase().includes(lower) ||
        unrealizedStr.toLowerCase().includes(lower) ||
        iso.toLowerCase().includes(lower) ||
        display.toLowerCase().includes(lower)
      );
    });
  };

  const handleSearchChange = (e) => {
    const term = e.target.value || '';
    setSearchTerm(term);
    setFilteredData(filterData(term, data));
    setSelectedRows([]);
    setEditingRowKey(null);
    setDuplicateError('');
  };

  // =============== FETCH BACKEND =================

  const fetchData = async () => {
    setLoading(true);
    setErrorMsg('');
    setDuplicateError('');
    setSelectedRows([]);
    setEditingRowKey(null);
    try {
      const result = await dailyPnlService.getAll(dbServer);
      const arr = Array.isArray(result) ? result : [];
      setData(arr);
      setFilteredData(filterData(searchTerm, arr));
    } catch (err) {
      console.error(err);
      setErrorMsg('Error al conectar con el servidor backend.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dbServer]);

  // =============== SELECCIÓN EN TABLA =================

  const handleSelectionChange = (e) => {
    const domRows = e.detail.selectedRows;
    const selectedItems = domRows.map((row) => {
      const index = row.getAttribute('data-index');
      return filteredData[index];
    });
    setSelectedRows(selectedItems);
  };

  // =============== MODAL (crear / editar completo) =================

  const handleEditSelectedModal = () => {
    if (selectedRows.length !== 1) return;
    modalRef.current.show(selectedRows[0]);
  };

  const handleSaveFromModal = async (formData, isEditMode) => {
    setDuplicateError(''); // Limpiamos error antes de empezar
    try {
      if (!confirm('¿Seguro que quieres guardar los cambios (Modal)?')) {
        return;
      }

      const list = Array.isArray(data) ? data : [];

      if (isEditMode) {
        const { originalAccount, originalDate, ...dataToSave } = formData;
        const isoOriginalDate = normalizeIsoDate(originalDate);
        const isoNewDate = normalizeIsoDate(dataToSave.date);
        const originalKey = `${String(originalAccount).toUpperCase()}_${isoOriginalDate}`;

        // --- VALIDAR DUPLICADO ANTES DE GUARDAR (EDIT MODAL) ---
        const duplicated = existsDuplicatePkInList(
          dataToSave.account,
          isoNewDate,
          list,
          originalKey
        );

        if (duplicated) {
          // 🎯 CORRECCIÓN: Usamos MessageStrip
          setDuplicateError(
            '⚠️ Ya existe un registro con esa Cuenta y Fecha. No se puede actualizar (Modal). Por favor, cambia la Cuenta o la Fecha.'
          );
          setTimeout(() => setDuplicateError(''), 7000); 
          return; // DETENEMOS EL PROCESO
        }

        const pkChanged =
          originalAccount &&
          isoOriginalDate &&
          (originalAccount !== dataToSave.account ||
            isoOriginalDate !== isoNewDate);

        if (pkChanged) {
          await dailyPnlService.deleteHard(
            originalAccount, isoOriginalDate, dbServer);
          await dailyPnlService.addOne(
            { ...dataToSave, date: isoNewDate }, dbServer);
        } else {
          await dailyPnlService.updateOne(
            { ...dataToSave, date: isoNewDate }, dbServer);
        }

        alert('✅ Registro actualizado correctamente (Modal).');
      } else {
        const isoDate = normalizeIsoDate(formData.date);

        // --- VALIDAR DUPLICADO EN CREATE (MODAL) ---
        const duplicated = existsDuplicatePkInList(
          formData.account, isoDate, list);

        if (duplicated) {
          // 🎯 CORRECCIÓN: Usamos MessageStrip
          setDuplicateError(
            '⚠️ Ya existe un registro con esa Cuenta y Fecha. No se puede crear (Modal). Por favor, cambia la Cuenta o la Fecha.'
          );
          setTimeout(() => setDuplicateError(''), 7000);
          return; // DETENEMOS EL PROCESO
        }

        await dailyPnlService.addOne(
          { ...formData, date: isoDate }, dbServer);
        alert('✅ Registro creado correctamente (Modal).');
      }

      modalRef.current.close();
      fetchData();
    } catch (err) {
      alert('Error al guardar (Modal): ' + err.message);
    }
  };

  // =============== INLINE EDIT =================

  const handleInlineAccountKeyDown = (e) => {
    const key = e.key;
    const allowedControlKeys = [
      'Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
      'Tab', 'Home', 'End'
    ];
    if (e.ctrlKey || e.metaKey) return;
    if (allowedControlKeys.includes(key)) return;
    if (/^[a-zA-Z0-9]$/.test(key)) return;
    e.preventDefault();
  };

  const handleInlineAccountChange = (e) => {
    let rawVal = e.target?.value ?? '';
    rawVal = rawVal.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const cleanVal = rawVal.toUpperCase().replace(/[^A-Z0-9]/g, '');
    e.target.value = cleanVal;
    setInlineFormData((prev) => ({ ...prev, account: cleanVal }));
  };

  const handleInlineInputChange = (e) => {
    const { name, value } = e.target;
    setInlineFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleInlineDateChange = (e) => {
    const value = e.target?.value ?? e.detail?.value ?? '';
    const iso = normalizeIsoDate(value);
    setInlineFormData((prev) => ({ ...prev, date: iso }));
  };

  const startInlineEdit = (row) => {
    const rawDate = row.date ? String(row.date) : '';
    const iso = normalizeIsoDate(rawDate);

    setEditingRowKey(getRowKey(row));
    setInlineFormData({
      ...row,
      date: iso,
      originalAccount: row.account,
      originalDate: iso
    });
  };

  const cancelInlineEdit = () => {
    setEditingRowKey(null);
    setInlineFormData({});
    setDuplicateError('');
  };

  const saveInlineEdit = async () => {
    setDuplicateError(''); // Limpiamos error antes de empezar
    try {
      if (!confirm('¿Seguro que quieres guardar los cambios (Inline)?')) {
        return;
      }

      const { originalAccount, originalDate, ...dataToSave } = inlineFormData;
      const isoOriginalDate = normalizeIsoDate(originalDate);
      const isoNewDate = normalizeIsoDate(dataToSave.date);
      const originalKey = `${String(originalAccount).toUpperCase()}_${isoOriginalDate}`;

      const list = Array.isArray(data) ? data : [];

      // --- VALIDACIÓN DE DUPLICADO PARA INLINE ---
      const duplicated = existsDuplicatePkInList(
        dataToSave.account, isoNewDate, list, originalKey);

      if (duplicated) {
        // 🎯 CORRECCIÓN: Usamos MessageStrip
        setDuplicateError(
          '⚠️ Ya existe otro registro con esa Cuenta y Fecha. No se puede actualizar (Inline). Por favor, cambia la Cuenta o la Fecha.'
        );
        setTimeout(() => setDuplicateError(''), 7000);
        return; // DETENEMOS EL PROCESO
      }

      const pkChanged =
        originalAccount &&
        isoOriginalDate &&
        (originalAccount !== dataToSave.account ||
          isoOriginalDate !== isoNewDate);

      if (pkChanged) {
        await dailyPnlService.deleteHard(
          originalAccount, isoOriginalDate, dbServer);
        await dailyPnlService.addOne(
          { ...dataToSave, date: isoNewDate }, dbServer);
      } else {
        await dailyPnlService.updateOne(
          { ...dataToSave, date: isoNewDate }, dbServer);
      }

      alert('✅ Registro actualizado correctamente (Inline).');

      setEditingRowKey(null);
      fetchData();
    } catch (err) {
      alert('Error al guardar inline: ' + err.message);
    }
  };

  // =============== BORRADO =================

  const handleDeleteSelected = async () => {
    const count = selectedRows.length;
    if (count === 0) return;
    if (!confirm(`¿Estás seguro de eliminar los ${count} registros seleccionados?`)) return;

    setLoading(true);
    try {
      const deletePromises = selectedRows.map((item) =>
        dailyPnlService.deleteHard(
          item.account, normalizeIsoDate(item.date), dbServer)
      );
      await Promise.all(deletePromises);
      fetchData();
    } catch (err) {
      alert('Error borrando: ' + err.message);
      setLoading(false);
    }
  };

  // =============== RENDER =================

  return (
    <>
      <ShellBar
        primaryTitle="Daily PNL Manager"
        secondaryTitle="Cinnalovers Finance"
        logo={<img src="https://sap.github.io/ui5-webcomponents/assets/images/sap-logo-svg.svg" alt="SAP Logo" />}
      />

      <div
        style={{
          backgroundColor: '#f5f7fa',
          minHeight: '100vh',
          padding: '2rem'
        }}
      >
        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
          
          {/* 🎯 MESSAGES - PRIMERO LOS CRÍTICOS (Connection Error) */}
          {errorMsg && (
            <MessageStrip design="Negative" style={{ marginBottom: '1rem' }}>
              {errorMsg}
            </MessageStrip>
          )}

          {/* 🎯 MESSAGES - LUEGO EL ERROR DE DUPLICADO (PK Error) */}
          {duplicateError && (
            <MessageStrip design="Warning" style={{ marginBottom: '1rem' }}>
              {duplicateError}
            </MessageStrip>
          )}

          <Card>
            {/* HEADER CUSTOM BLANCO: Título + Filtro + Botones */}
            <div
              style={{
                padding: '1rem 1rem 0.5rem 1rem',
                borderBottom: '1px solid #eee',
                marginBottom: '0.5rem'
              }}
            >
              <FlexBox
                justifyContent={FlexBoxJustifyContent.SpaceBetween}
                alignItems={FlexBoxAlignItems.Center}
                style={{ gap: '1rem', flexWrap: 'wrap' }}
              >
                {/* IZQUIERDA: Título */}
                <FlexBox
                  alignItems={FlexBoxAlignItems.Center}
                  style={{ gap: '0.5rem' }}
                >
                  <Icon name="table-view" />
                  <div>
                    <div style={{ fontWeight: 'bold', fontSize: '1.1rem' }}>
                      Movimientos Financieros
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#777' }}>
                      Mostrando {filteredData.length} registros •{' '}
                      {selectedRows.length} seleccionados
                    </div>
                  </div>
                </FlexBox>

                {/* DERECHA: Fuente + Buscador + Botones */}
                <FlexBox
                  alignItems={FlexBoxAlignItems.Center}
                  style={{ gap: '0.5rem', flexWrap: 'wrap' }}
                >
                  {/* Fuente de datos */}
                  <FlexBox
                    alignItems={FlexBoxAlignItems.Center}
                    style={{
                      gap: '0.3rem',
                      padding: '0.25rem 0.5rem',
                      borderRadius: '0.5rem',
                      border: '1px solid #ddd',
                      background: '#fff'
                    }}
                  >
                    <Icon name="database" style={{ color: '#0a6ed1' }} />
                    <Label style={{ fontWeight: 'bold' }}>Fuente:</Label>
                    <Select
                      value={dbServer}
                      onChange={(e) =>
                        setDbServer(e.detail.selectedOption.textContent.toLowerCase())
                      }
                    >
                      <Option selected={dbServer === 'mongodb'}>MongoDB</Option>
                      <Option selected={dbServer === 'azure'}>Azure</Option>
                    </Select>
                  </FlexBox>

                  {/* Buscador */}
                  <Input
                    placeholder="Buscar (cuenta, fecha, monto...)"
                    value={searchTerm}
                    onInput={handleSearchChange}
                    icon={<Icon name="search" />}
                    style={{ minWidth: '220px' }}
                  />

                  {/* Botones */}
                  <Button icon="refresh" design="Transparent" onClick={fetchData} tooltip="Recargar datos" />
                  <Button icon="edit" design="Transparent" onClick={handleEditSelectedModal} disabled={selectedRows.length !== 1} tooltip="Editar en ventana (Modal)">Modal</Button>
                  <Button icon="signature" design="Transparent" onClick={() => selectedRows[0] && startInlineEdit(selectedRows[0])} disabled={selectedRows.length !== 1} tooltip="Editar directamente en la tabla">Inline</Button>
                  <Button icon="delete" design="Transparent" style={{ color: selectedRows.length > 0 ? '#b00' : 'inherit' }} onClick={handleDeleteSelected} disabled={selectedRows.length === 0} tooltip="Eliminar seleccionados">({selectedRows.length})</Button>
                  <Button icon="add" design="Emphasized" onClick={() => modalRef.current.show(null)}>Nuevo</Button>
                </FlexBox>
              </FlexBox>
            </div>

            {/* CUERPO: TABLA */}
            <div style={{ padding: '0 1rem 1rem 1rem' }}>
              <Table
                mode={TableMode.MultiSelect}
                onSelectionChange={handleSelectionChange}
                noDataText={loading ? 'Cargando datos...' : 'No hay datos disponibles.'}
                columns={<>
                    <TableColumn style={{ width: '12rem' }}><Label>Cuenta</Label></TableColumn>
                    <TableColumn style={{ width: '15rem' }}><Label>Fecha</Label></TableColumn>
                    <TableColumn style={{ width: '10rem' }}><Label>Realized ($)</Label></TableColumn>
                    <TableColumn style={{ width: '10rem' }}><Label>Unrealized ($)</Label></TableColumn>
                    <TableColumn style={{ width: '80px', textAlign: 'center' }}><Label>Acciones</Label></TableColumn>
                  </>}
              >
                {filteredData.map((row, index) => {
                  const isEditing = editingRowKey === getRowKey(row);
                  const rawDate = row.date ? String(row.date) : '';
                  const iso = normalizeIsoDate(isEditing && inlineFormData.date ? inlineFormData.date : rawDate);
                  const displayDate = toDisplayDate(iso);

                  return (
                    <TableRow key={`${row.account}-${index}`} data-index={index}>
                      {/* Cuenta */}
                      <TableCell>
                        {isEditing ? (
                          <Input name="account" value={inlineFormData.account ?? row.account} onKeyDown={handleInlineAccountKeyDown} onInput={handleInlineAccountChange} style={{ minWidth: '120px' }} />
                        ) : (
                          <Text style={{ fontWeight: 'bold', color: '#333' }}>{row.account}</Text>
                        )}
                      </TableCell>

                     {/* Fecha */}
                      <TableCell>
                        {isEditing ? (
                          <DatePicker 
                                value={displayDate} 
                                formatPattern="dd/MM/yyyy" 
                                onChange={handleInlineDateChange} 
                                style={{ width: '140px' }} 
                            />
                        ) : (
                          <Label>
                            {/* ✅ CORRECCIÓN DE ZONA HORARIA APLICADA AQUÍ */}
                            {row.date ? toDisplayDate(row.date) : 'N/A'} 
                          </Label>
                        )}
                      </TableCell>

                      {/* Realized */}
                      <TableCell>
                        {isEditing ? (
                          <Input name="realized" type="Number" value={inlineFormData.realized} onInput={handleInlineInputChange} style={{ minWidth: '100px' }} />
                        ) : (
                          <Label design={row.realized >= 0 ? 'Positive' : 'Negative'}>{parseFloat(row.realized)}</Label>
                        )}
                      </TableCell>

                      {/* Unrealized */}
                      <TableCell>
                        {isEditing ? (
                          <Input name="unrealized" type="Number" value={inlineFormData.unrealized} onInput={handleInlineInputChange} style={{ minWidth: '100px' }} />
                        ) : (
                          <Label design={row.unrealized >= 0 ? 'Positive' : 'Negative'}>{parseFloat(row.unrealized)}</Label>
                        )}
                      </TableCell>

                      {/* Acciones */}
                      <TableCell>
                        <FlexBox justifyContent={FlexBoxJustifyContent.Center}>
                          {isEditing ? (
                            <>
                              <Button icon="accept" design="Positive" onClick={saveInlineEdit} style={{ marginRight: '5px' }} tooltip="Confirmar cambios" />
                              <Button icon="decline" design="Negative" onClick={cancelInlineEdit} tooltip="Cancelar" />
                            </>
                          ) : null}
                        </FlexBox>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </Table>
            </div>
          </Card>
        </div>
      </div>

      <DailyPnlModal ref={modalRef} onSave={handleSaveFromModal} onClose={() => {}} />
    </>
  );
}

export default App;