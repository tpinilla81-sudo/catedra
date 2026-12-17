export type MethodologyNode = {
  id: string;
  label: string;
  children?: MethodologyNode[];
};

export const PLANIFICACION_METODOLOGICA: MethodologyNode[] = [
  {
    id: "activacion",
    label: "ACTIVACIÓN",
  },
  {
    id: "fase-ofensiva",
    label: "FASE OFENSIVA",
    children: [
      {
        id: "juegos-de-posicion",
        label: "JUEGOS DE POSICIÓN",
        children: [
          { id: "jp-ubicacion-ocupacion", label: "Tareas de ubicación y ocupación espacial" },
          { id: "jp-relaciones-posicionales", label: "Tareas de establecimiento de relaciones posicionales" },
          { id: "jp-movilidad-reorganizacion", label: "Tareas de movilidad y reorganización posicional" },
          { id: "jp-progresion-lineas", label: "Tareas de progresión y superación de líneas" },
          { id: "jp-ocupacion-finalizacion", label: "Tareas de ocupación y organización en zonas de finalización" },
          { id: "jp-generacion-ventajas", label: "Tareas de generación y aprovechamiento de ventajas" },
          { id: "jp-equilibrio-ofensivo", label: "Tareas de mantenimiento del equilibrio ofensivo" },
          { id: "jp-modelo-ofensivo", label: "Tareas de reproducción del modelo ofensivo" },
        ],
      },
      {
        id: "juegos-de-posesion",
        label: "JUEGOS DE POSESIÓN",
        children: [
          { id: "jpos-basica", label: "Conservación básica" },
          { id: "jpos-colectiva", label: "Conservación colectiva" },
          { id: "jpos-superioridad", label: "Conservación con superioridad" },
          { id: "jpos-espacial", label: "Conservación espacial" },
          { id: "jpos-posicional", label: "Conservación posicional" },
          { id: "jpos-progresion", label: "Conservación y progresión" },
          { id: "jpos-profundidad", label: "Conservación y profundidad" },
          { id: "jpos-finalizacion", label: "Conservación y finalización" },
          { id: "jpos-transicion", label: "Conservación y transición" },
          { id: "jpos-circulacion", label: "Tareas de conservación y circulación" },
        ],
      },
      {
        id: "juegos-de-progresion",
        label: "JUEGOS DE PROGRESIÓN",
        children: [
          { id: "jpr-superacion-lineas", label: "Tareas de superación de líneas" },
          { id: "jpr-progresion-vertical", label: "Tareas de progresión vertical" },
          { id: "jpr-progresion-espacios", label: "Tareas de progresión por los espacios" },
          { id: "jpr-progresion-oposicion", label: "Tareas de progresión ante oposición" },
          { id: "jpr-modelo-juego", label: "Tareas de aplicación al modelo de juego" },
        ],
      },
      {
        id: "juegos-de-finalizacion",
        label: "JUEGOS DE FINALIZACIÓN",
        children: [
          { id: "jf-analitica", label: "Tareas de finalización analítica" },
          { id: "jf-oposicion-pasiva", label: "Tareas de finalización con oposición pasiva o condicionada" },
          { id: "jf-oposicion-activa", label: "Tareas de finalización con oposición activa" },
          { id: "jf-combinativas", label: "Tareas de finalización en situaciones combinativas" },
          { id: "jf-contextualizadas", label: "Tareas de finalización contextualizadas en el juego" },
        ],
      },
    ],
  },
  {
    id: "transicion-defensiva",
    label: "TRANSICIÓN DEFENSIVA",
  },
  {
    id: "fase-defensiva",
    label: "FASE DEFENSIVA",
    children: [
      { id: "fd-ocupacion-distribucion", label: "Tareas de ocupación y distribución espacial defensiva" },
      { id: "fd-relaciones-defensivas", label: "Tareas de establecimiento de relaciones defensivas" },
      { id: "fd-movilidad-basculacion", label: "Tareas de movilidad y basculación colectiva" },
      { id: "fd-presion-orientacion", label: "Tareas de presión y orientación defensiva" },
      { id: "fd-proteccion-porteria", label: "Tareas de protección de espacios y portería" },
      { id: "fd-control-vigilancia", label: "Tareas de control y vigilancia del adversario" },
      { id: "fd-equilibrio-seguridad", label: "Tareas de equilibrio y seguridad defensiva" },
      { id: "fd-modelo-defensivo", label: "Tareas de reproducción del modelo defensivo" },
    ],
  },
  {
    id: "transicion-ofensiva",
    label: "TRANSICIÓN OFENSIVA",
  },
  {
    id: "rondos",
    label: "RONDOS",
    children: [
      { id: "rondo-basico", label: "Rondo básico o tradicional" },
      { id: "rondo-posicional", label: "Rondo posicional" },
      { id: "rondo-transicion", label: "Rondo de transición" },
      { id: "rondo-direccional", label: "Rondo direccional" },
      { id: "rondo-finalizacion", label: "Rondo con finalización" },
      { id: "rondo-competitivo", label: "Rondo competitivo" },
      { id: "rondo-tactico", label: "Rondo táctico" },
    ],
  },
  {
    id: "ssg",
    label: "TAREAS EN ESPACIOS REDUCIDOS (SSG)",
  },
  {
    id: "partidos-condicionados",
    label: "PARTIDOS CONDICIONADOS",
  },
  {
    id: "abp",
    label: "TAREAS PARA A.B.P.",
    children: [
      { id: "abp-saque-esquina", label: "SAQUE DE ESQUINA" },
      { id: "abp-falta-frontal", label: "FALTA FRONTAL" },
      { id: "abp-falta-escorada", label: "FALTA ESCORADA" },
      { id: "abp-falta-lateral", label: "FALTA LATERAL" },
      { id: "abp-saque-banda", label: "SAQUE DE BANDA" },
    ],
  },
];
