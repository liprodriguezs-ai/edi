# QA de usuario — dos rondas (2026-10-25)

Pruebas como usuario real sobre la app corriendo (navegador + API), con énfasis en la
captura de la Prueba EDI. Rama `fix/qa-user-rounds`. Seguimiento en
`odd/tasks/qa-user-rounds.md`.

**Resultado**: 22 defectos corregidos en 17 commits, con prueba que falla sin el arreglo.
Quedan **16 decisiones de producto** y **7 reglas de cálculo** para analizar (abajo).

Suites al cierre: frontend 559/559, typecheck limpio; backend en la sección "Verificación".

---

## Datos de prueba

| Qué | Valor |
|---|---|
| Organización | Centro de Salud Coyoacán QA (cortesía, plan Básico) — creada por el asistente de super-admin, sin Stripe |
| Admin | `admin.coyoacan@qa.mx` / `Qa12345678` (también es profesional) |
| Recepción | `recepcion.coyoacan@qa.mx` / `Qa12345678` |
| Pacientes | Sofía (prematura 32 sem, rojo), Valeria (40 m, verde, luego eliminada), Lucía (12 m, a elección G10, rojo sin cerrar), Ana (4a11m15d), Eva (5a11m15d), Diego (6 años), Mateo (27 días) |

---

## Corregido

| # | Defecto | Commit |
|---|---|---|
| 1 | `Escape` en un desplegable dentro de un modal/panel cerraba **todo el modal** y se perdía lo capturado | `2610f1b` |
| 2 | **Bloqueante**: un centro nuevo no podía aplicar ninguna Prueba EDI (sin profesionales, "Sin resultados"); el onboarding no lo pedía. Ahora es un paso requerido y el panel explica cómo registrar uno | `2610f1b` |
| 3 | La admin de la organización no tenía "Usuarios" en su menú (sólo por URL) | `2610f1b` |
| 4 | Profesional recién creado aparecía como "—" y sólo con nombre de pila | `2610f1b` |
| 5 | Factores de riesgo derivados mostraban sólo un candado, sin decir Sí/No; texto "edad gestacional registrado" | `8134a3d` |
| 6 | Fechas en orden inglés ("oct 25, 2026") en toda la app | `f526941` |
| 7 | Validación con nombres técnicos: "El campo **birth date** debe ser… **2026-10-25**"; fecha futura sin validación en el cliente | `cf28bff` |
| 8 | Se aceptaban 12 meses de lactancia en una bebé de 6 meses | `cf28bff` |
| 9 | Configuración y Reportes partidos en subtítulos "CORE / EVALUACIÓN" | `7cbce1d`, `086f70d` |
| 10 | Usuario recién creado aparecía con Rol "—" | `88cca54` |
| 11 | "1 citas hoy", "1 pruebas EDI por aplicar" | `54f30e4` |
| 12 | Recepción veía "Sin Pruebas EDI calificadas" (falso) y "Ver pruebas" abría una página en blanco | `bb00560` |
| 13 | "Prueba EDI no aplicable" regresaba al reporte global en vez del expediente | `36aeb18` |
| 14 | Aviso "no se tomó en cuenta en el cálculo" cuando sí contaba la respuesta capturada a mano | `4f51d32` |
| 15 | Próxima cita tras cerrar la prueba sin profesional precargado | `0d949eb` |
| 16 | Calendario con meses en inglés (según el navegador) y años desde 1940 para una fecha de nacimiento | `bfa1121` |
| 17 | Sesiones de estimulación mostraban Profesional "—" siempre (include no permitido) | `1134ebe` |
| 18 | Profesional nombrado sólo por su nombre de pila en 14 pantallas ("Mariana") | `1134ebe` |
| 19 | Listas vacías sin filtros decían "ajusta tus filtros" | `61bce94` |
| 20 | "Tenants"/"Nuevo tenant" en la UI del super-admin | `b47c774` |
| 21 | Columna "Base de datos" siempre vacía (sistema de una sola base) | `b47c774` |
| 22 | "organizaciones exentos"; "Signos de alerta" junto al eje "Señales de Alerta" | `b47c774` |

---

## Decisiones pendientes (tuyas)

Ordenadas por impacto. Cada una con mi recomendación.

**D1. No existe un rol clínico.** Sólo hay *Administrador* y *Recepción*. Quien aplica la
prueba tiene que ser administrador (con acceso a usuarios, facturación, etc.).
*Recomiendo*: un rol "Profesional de salud" (pacientes, pruebas, seguimientos, sin
administración).

**D2. Segunda Prueba EDI el mismo día.** Desde la sala de espera, "Atender" a Sofía creó otra
visita (folio V-2026-000007) y otra prueba, aunque ya tenía una cerrada ese día. Sin aviso.
*Recomiendo*: advertir y ofrecer abrir la existente.

**D3. Prueba a elección muy por encima de la edad.** Lucía (12 m) con Grupo 10 (19–24 m)
salió **Rojo** y generó referencias. No hay advertencia al elegir, ni marca de "corresponde
por edad" en la lista de grupos. *Recomiendo*: marcar el grupo por edad y confirmar si se
elige uno superior.

**D4. Las pruebas calificadas pero sin cerrar cuentan en Indicadores** (Lucía: "aplicadas 3,
completadas 2"). Aún pueden cambiar. *Recomiendo*: contar sólo cerradas, o mostrar ambas.

**D5. Pruebas de pacientes eliminados siguen en Indicadores** (Valeria eliminada, su verde
sigue contando). Puede ser correcto para estadística; hay que decidirlo explícitamente.

**D6. Visita creada antes de saber si la prueba aplica.** Diego (6 años): "Nueva Prueba EDI"
creó la visita y luego dijo "no aplicable". Evitarlo exige duplicar en el cliente la regla de
edad (con edad corregida). *Recomiendo*: dejarlo; el niño sí acudió.

**D7. Completar "Referencia a especialista" sin registrar ninguna referencia** está permitido.
*Recomiendo*: exigir al menos una.
*Resuelto (2026-12-01)*: "Completar" una referencia a especialista sin ninguna referencia
registrada responde "Registra al menos una referencia antes de completar el seguimiento…".
Si no se refirió al paciente, se cancela con el motivo. Los demás tipos no cambian.

**D8. Límite de 3 sesiones por usuario.** Si la enfermera entra en otro equipo, la captura en
curso recibe 401, **se pierden las respuestas no enviadas** y al volver a entrar la manda a la
Agenda, no a la captura. *Recomiendo*: volver a la página de origen tras el login y guardar
el borrador local.
*Resuelto (2026-12-01)*: el límite de 3 se queda. Al terminar la sesión, el login avisa
"Tu sesión terminó…" y, al volver a entrar, regresa a la pantalla donde estaba. Sin borrador
local: las respuestas ya guardadas siguen en el servidor.

**D9. Edad del paciente con tres formatos** en la misma ficha: lista "6 meses 10 días"
(calendario), expediente "6 meses 13 días" (meses de 30), nutrición "0 año(s), 6 mes(es) y 10
día(s)". Depende de C1. *Recomiendo*: una sola función en toda la app.

**D10. "Registrar sin cita" no permite crear al paciente** si no existe ("Sin resultados").
Es lo normal en una primera consulta. *Recomiendo*: botón "Nuevo paciente" en el desplegable.
*Resuelto (2026-12-01)*: debajo del buscador de paciente (en "Registrar sin cita" y en
"Agendar cita") hay un enlace "¿No aparece? Nuevo paciente". Abre el alta de paciente y, al
guardar, el paciente queda seleccionado. Sólo lo ve quien puede crear pacientes.

**D11. "Talla al nacer (mm)".** En consulta se mide en centímetros. *Recomiendo*: capturar en
cm y guardar en mm (como ya se hace con peso/talla de la prueba).
*Resuelto (2026-12-01)*: "Talla al nacer (cm)" con un decimal (p. ej. 49.5); se guarda en
mm como antes, sin cambio en el servidor.

**D12. La cabecera del expediente sólo muestra edad cronológica** aun para prematuros.
*Recomiendo*: agregar "corregida" cuando aplique (la captura ya lo hace).
*Resuelto (2026-12-02)*: la cabecera y la tarjeta del expediente dicen "7 meses 17 días ·
corregida 5 meses 22 días" en prematuros menores de 2 años. La calcula el servidor
(GET /screening/corrected-age, la misma regla de la Prueba EDI); sólo para quien tiene
permiso de "Edad corregida".

**D13. Consultas prenatales y días en UCIN no derivan su factor de riesgo**, aunque están
capturados (ver C4). Hoy la enfermera los contesta de nuevo a mano.
*Decidido (2026-12-01)*: se queda así (ver C4).

**D14. CURP con fecha distinta a la de nacimiento** se acepta (sólo bandera interna
`curp_mismatch`). ¿Se avisa en pantalla?
*Decidido (2026-12-02)*: se queda así, no es prioritario.

**D15. "Perfil de Usuario"** (RFC/CURP del personal, resto de plantilla) llega al menú sin
ruta. ¿Se elimina el módulo?
*Resuelto (2026-12-02)*: sale del menú de Configuración (CSV + migración para bases ya
sembradas). El módulo y sus datos se quedan: la anonimización y la privacidad los usan.

**D16. Detalles de UX menores**: el calendario de Agenda no se desplaza a la hora actual ni a
la cita recién creada; leyenda "Llegó" vs etiqueta "En espera"; "Cerrar día" no aparece en
vista Lista; el detalle de un seguimiento no enlaza a la prueba que lo originó; dos controles
de fecha distintos (nativo vs. calendario); testimonio "Dra. Lorena Ramírez" en el login
(¿real?); "Autoritativo"/"Motor 1.0.0" en el historial de calificaciones; el aviso de
"no aplicable" da la edad en días ("2196 días").
*Resuelto (2026-12-02)*: leyenda "En espera" (igual que la etiqueta); "Cerrar día" también en
vista Lista (cierra el primer día de la lista y el diálogo dice la fecha); el seguimiento
enlaza "Ver la Prueba EDI que lo originó"; sin testimonios inventados en login y registro;
el historial dice "Oficial"/"Simulación" y "Instrumento", sin "Motor". El "2196 días" ya lo
resolvió C1. Pendientes por decisión: desplazar el calendario a la hora actual y unificar
los controles de fecha.

---

## Reglas de cálculo para analizar (no las toqué)

**C1. Meses de 30 días — el hallazgo más importante.** Los grupos de edad están en datos como
rangos de días con meses de 30 (G14 = 1470–1799, G15 = 1800–2159). Un mes de calendario
tiene ~30.4 días, así que el desfase crece con la edad:

| Paciente | Edad de calendario | Días | Grupo aplicado | Grupo esperado por meses |
|---|---|---|---|---|
| Ana Frontera | 4 años 11 meses 15 días (59 m) | 1810 | **Grupo 15** (60–71 m) | Grupo 14 (49–59 m) |
| Eva Límite | 5 años 11 meses 15 días (71 m) | 2175 | **"No aplicable"** | Grupo 15 |

La propia lista de pacientes muestra a Ana con "4 años 11 meses 15 días" mientras su prueba
dice Grupo 15. Hay que confirmar con el manual EDI si los rangos oficiales son en días
(entonces está bien) o en meses cumplidos (entonces la conversión ×30 corre las fronteras
hasta ~1 mes en edades mayores). Mismo efecto en la próxima cita: "6 meses" = 180 días
(23-abr-2027 en vez de 25-abr-2027).

**C2. Prematurez cuenta dos veces.** Sofía (32 sem): baja de grupo por edad corregida (G5→G4)
**y** suma "Gestación menor a 34 semanas" como factor de riesgo. Con 1 eje amarillo, ese
factor la lleva a **Rojo** (regla 10: ≥1 amarillo + alerta/factores ≥1). Fiel a los datos;
confirmar que es la intención del instrumento.

**C3. Estado nutricional de prematuros con edad cronológica.** Sofía 6.2 kg sale
"Desnutrición leve" con 6m10d; con su edad corregida (4m17d) sería peso normal. La OMS
recomienda edad corregida hasta los 24 meses.
*Resuelto (2026-12-01)*: menores de 37 semanas y menores de 2 años se clasifican con la
edad corregida, con el mismo `AgeResolver` de la Prueba EDI. Las mediciones anteriores
conservan su clasificación.

**C4. Sólo 3 de 7 factores se derivan** (gestación <34, peso ≤1500 g, madre <16). Consultas
prenatales y UCIN ya están en antecedentes; su derivación sería directa (≤2 consultas;
UCIN ≥4 días).
*Decidido (2026-12-01)*: sin cambio. El sistema anterior sólo marcaba solo el FRB3
(gestación); los demás se contestaban a mano. No se agrega más derivación. Sí se muestra
el dato del expediente debajo de la pregunta, sólo como referencia ("Expediente: 1 consulta
prenatal").

**C5. Límite superior 2159 días** (ver C1): "5 años 11 meses" de calendario llega a ~2190.
*Resuelto con C1*: los grupos se eligen por meses cumplidos, así que 5 años 11 meses entra.

**C6. Reactivo repetido**: el alterno de Motriz gruesa del Grupo 3 ("Sostenido por el tronco…
mantiene su cabeza firme") es casi la misma pregunta que una Señal de Alarma del Grupo 4.
Contestarlas distinto es posible. Contenido del instrumento.

**C7. Invariante 1 verificado**: enviar `result_color_id`/contadores por API se ignora; una
prueba cerrada responde "congelada". Correcto — sólo para constancia.

---

## Cobertura

**Ronda 1**: alta manual de organización (cortesía, sin Stripe) y admin · login/logout ·
onboarding · Mi centro (CLUES) · profesionales · usuarios y roles · paciente (validaciones) ·
antecedentes perinatales · Prueba EDI de prematura con edad corregida, factores derivados,
somatometría, evaluación alterna, calificación, cierre y cita · seguimientos generados ·
recepción: agenda, cita, llegada, sala de espera, expediente.

**Ronda 2 (casos nuevos)**: límites de edad (27 días, 6 años, frontera 59/71 meses) · niño a
término en verde con cita propuesta (NOM-031) · Prueba EDI a elección con grupo superior y
alternos en 4 ejes (rojo) · manipulación del resultado por API · resolución de referencia ·
notificaciones · segunda prueba el mismo día · captura en móvil (390 px) · indicadores ·
edad corregida · sesión de estimulación · eliminación de paciente con prueba.

**No cubierto**: grupos de estimulación con asistencia, exportes a Excel/PDF, reportes
programados, correo/WhatsApp, facturación con Stripe (excluido a pedido).

---

## Verificación

- Frontend: `pnpm exec vitest run` → 559/559; `tsc` limpio.
- Backend: suite completa en paralelo → 1100 pruebas, 5 fallos. 4 pasan en serie
  (`ImmutabilityTest` ×2, `PatientReportsTest`, `PatientAuditTest`: inestabilidad conocida
  bajo `--parallel`, ver AGENTS.md §5). El quinto (`HealthCenterOnboardingTest`) fijaba el
  onboarding de un solo paso: actualizado al nuevo paso de profesionales, verde.
- Entorno: la máquina corrió con carga 50–67 por contenedores de otros proyectos; los tiempos
  de carga observados no se reportan como hallazgos.
