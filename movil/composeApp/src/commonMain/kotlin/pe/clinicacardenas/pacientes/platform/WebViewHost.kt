package pe.clinicacardenas.pacientes.platform

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier

@Composable
expect fun ClinicWebView(url: String, token: String, userJson: String, onExit: () -> Unit, modifier: Modifier)
