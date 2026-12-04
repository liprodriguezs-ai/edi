# QA de usuario en dos rondas
Objetivo: probar la app como usuario real (énfasis en la captura EDI), corregir errores evidentes, documentar decisiones y dudas de cálculo.
Rama: fix/qa-user-rounds · Entrega: commits por unidad, push/PR los decide el usuario · Runner: vitest (frontend), php artisan test (backend).

## Specs
- S1 "quiero que hagas pruebas de como lo haria un usuario, normal, quiero que identifiques cualquier problema de funcionalidad y de navegacion e inconsistencias en el sistema"
- S2 "revices todos sobre uix, navegues ocmo lo haria un usuario normal, detengando probelmas de navegacion bugs"
- S3 "crea un nuevo tenant, si el problema es stripe por fa salta la parte esta parte crea el tenan manual"
- S4 "enfoques la parte de la captura, usa cualquier rol y actua como lo haria un usuario normal clicke todo lo clickeable, configura registra, analiza resultados"
- S5 "lo errores evidentes se tienen que corregir"
- S6 "los problemas que necesitan de una desicion mia, docuemntalos y hasta el final decidimos"
- S7 "si es un error de calculo de la prueba edit aqui ojo tambien anotalo al final"
- S8 "lanza dos rondas, la siguiente mejor que la pasada y tratando de cubrir casos que no se cubrieron en la primera tanda"

## Tasks
- T1 S3 inline — alta manual de organización (cortesía) + admin · hecho (Centro de Salud Coyoacán QA / admin.coyoacan@qa.mx)
- T2 S1,S2,S4,S5 inline — ronda 1: navegación y captura, correcciones evidentes · hecho (2610f1b, 8134a3d, f526941, cf28bff, 7cbce1d, 88cca54, 54f30e4, bb00560)
- T3 S6,S7 inline — reporte de decisiones y dudas de cálculo (qa/2026-10-25-rondas-usuario.md) · hecho
- T4 S8 inline — ronda 2: casos no cubiertos · hecho (086f70d, 36aeb18, 4f51d32, 0d949eb, bfa1121, 1134ebe, 61bce94, b47c774)

## Log
- L1 (2026-10-25) "hola, quiero que hagas pruebas de como lo haria un usuario, normal, quiero que identifiques cualquier problema de funcionalidad y de navegacion e inconsistencias en el sistema, y ademas quiero que revices todos sobre uix, navegues ocmo lo haria un usuario normal, detengando probelmas de navegacion bugs, no quiero pretectos no quiero excusas de que es que no pude hacer esto por que no habia otro, tienes libertad para eliminar editra o crear lo que seas, crea un nuevo tenant, si el problema es stripe por fa salta la parte esta parte crea el tenan manual, lo que quiero es que te enfoques la parte de la captura, usa cualquier rol y actua como lo haria un usuario normal clicke todo lo clickeable, configura registra, analiza resultados, para identificar problemas. lo errores evidentes se tienen que corregir, los problemas que necesitan de una desicion mia, docuemntalos y hasta el final decidimos, si es un error de calculo de la prueba edit aqui ojo tambien anotalo al final, por que como es un regla que no depende de mi, hay que analizarla, pero lanza dos rondas, la siguiente mejor que la pasada y tratando de cubrir casos que no se cubrieron en la primera tanda"
- L2 Entorno: vite propio en localhost:5292 → API localhost:8090 (la IP de LAN cambió y .env.localhost tiene una vieja).
- L3 Ronda 1 cerrada: 11 correcciones en 8 commits; hallazgos de decisión y de cálculo en el borrador (se vuelcan a qa/2026-10-25-rondas-usuario.md al final).
- L4 Entorno: carga promedio 50-67 por contenedores de otros proyectos (django y otros); los tiempos de carga no se reportan como hallazgos.
- L5 Ronda 2 cerrada: límites de edad, a elección, alternos múltiples, API tampering, seguimientos, móvil, reportes, estimulación, borrado. 8 commits más. Reporte: qa/2026-10-25-rondas-usuario.md (16 decisiones D1-D16, 7 reglas de cálculo C1-C7; C1 meses de 30 días es el principal).
