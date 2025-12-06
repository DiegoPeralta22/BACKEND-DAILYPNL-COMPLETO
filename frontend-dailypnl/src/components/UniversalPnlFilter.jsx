// src/components/UniversalPnlFilter.jsx
import React, { useState, useEffect } from "react";
import {
  Card,
  CardHeader,
  List,
  StandardListItem,
  Input,
  Title,
  Badge,
  Icon,
  FlexBox
} from "@ui5/webcomponents-react";
import "@ui5/webcomponents-icons/dist/search.js";

/**
 * Props:
 *  - data: array con todos los registros (de Mongo/Azure)
 *  - onFilter: callback(filteredArray) → el padre decide qué hacer
 */
export default function UniversalPnlFilter({ data = [], onFilter }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [filteredData, setFilteredData] = useState(data);

  // Cuando cambie la data original, reseteamos filtro
  useEffect(() => {
    setFilteredData(data);
  }, [data]);

  useEffect(() => {
    if (!searchTerm) {
      setFilteredData(data);
      onFilter && onFilter(data);
      return;
    }

    const lowerTerm = searchTerm.toLowerCase();

    // FILTRO UNIVERSAL: busca en cualquier campo
    const results = data.filter((item) => {
      const allValues = Object.values(item);
      return allValues.some((val) =>
        String(val).toLowerCase().includes(lowerTerm)
      );
    });

    setFilteredData(results);
    onFilter && onFilter(results);
  }, [searchTerm, data, onFilter]);

  return (
    <div style={{ marginBottom: "1.5rem" }}>
      <Title level="H3" style={{ marginBottom: "10px" }}>
        Buscador de PnL
      </Title>

      {/* INPUT DEL BUSCADOR */}
      <Card style={{ marginBottom: "10px" }}>
        <div style={{ padding: "10px" }}>
          <Input
            icon={<Icon name="search" />}
            placeholder="Escribe para buscar (ej: 1250, REAL, 2023...)"
            onInput={(e) => setSearchTerm(e.target.value)}
            style={{ width: "100%" }}
          />
        </div>
      </Card>

      {/* LISTA DE RESULTADOS RÁPIDOS (opcional, solo vista previa) */}
      <Card
        header={
          <CardHeader
            titleText="Resultados"
            status={<Badge>{filteredData.length}</Badge>}
          />
        }
      >
        <List noDataText="No se encontraron datos">
          {filteredData.map((item) => (
            <StandardListItem
              key={item.id || `${item.account}-${item.date}`}
              description={`${item.date} • ID: ${
                item.id || `${item.account}-${item.date}`
              }`}
              info={item.realized?.toString()}
              infoState={item.realized >= 0 ? "Success" : "Error"}
            >
              <FlexBox justifyContent="SpaceBetween" style={{ width: "100%" }}>
                <b>{item.account}</b>
                <span style={{ fontSize: "0.8rem", color: "gray" }}>
                  (Unrealized: {item.unrealized})
                </span>
              </FlexBox>
            </StandardListItem>
          ))}
        </List>
      </Card>
    </div>
  );
}
