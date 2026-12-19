& {
    $ErrorActionPreference = "Stop"
    $projetoTrix = "aerial-valor-456218-n9"
    $contaTrix = "trix-wix-staging@$projetoTrix.iam.gserviceaccount.com"
    $origemTrix = "https://trix-api-staging-szj4l7qc5q-rj.a.run.app"
    $papelTrix = "roles/iam.serviceAccountOpenIdTokenCreator"
    $membroTrix = "user:medicatrix2025@gmail.com"
    $gcloudTrix = "$env:LOCALAPPDATA\Google\Cloud SDK\google-cloud-sdk\bin\gcloud.cmd"
    if (-not (Test-Path -LiteralPath $gcloudTrix)) {
        $localizadoTrix = Get-Command gcloud.cmd -ErrorAction SilentlyContinue
        if (-not $localizadoTrix) { throw "gcloud nao localizado." }
        $gcloudTrix = $localizadoTrix.Source
    }
    if (-not (Get-Command Set-Clipboard -ErrorAction SilentlyContinue)) {
        throw "Area de transferencia indisponivel."
    }
    $limiteTrix = [DateTime]::UtcNow.AddMinutes(15).ToString("yyyy-MM-ddTHH:mm:ssZ")
    $tituloTrix = "trix_wix_probe_" + [DateTime]::UtcNow.ToString("yyyyMMddHHmmss")
    $condicaoTrix = "expression=request.time < timestamp('$limiteTrix'),title=$tituloTrix"
    $concedidoTrix = $false
    $concluidoTrix = $false
    $limpezaTrix = $true
    $acessoTrix = $tokenTrix = $respostaTrix = $null
    $etapaTrix = "PERMISSAO_TEMPORARIA"
    try {
        $argumentosTrix = @(
            "iam", "service-accounts", "add-iam-policy-binding", $contaTrix,
            "--project=$projetoTrix", "--member=$membroTrix",
            "--role=$papelTrix", "--condition=$condicaoTrix", "--quiet"
        )
        & $gcloudTrix @argumentosTrix
        if ($LASTEXITCODE -ne 0) { throw "Permissao temporaria nao confirmada." }
        $concedidoTrix = $true
        $etapaTrix = "CREDENCIAL_DO_OPERADOR"
        $acessoTrix = & $gcloudTrix auth print-access-token "--account=medicatrix2025@gmail.com"
        if ($LASTEXITCODE -ne 0 -or -not $acessoTrix) {
            throw "Credencial do operador indisponivel."
        }
        $acessoTrix = ($acessoTrix -join "").Trim()
        $etapaTrix = "EMISSAO_DO_TOKEN"
        $pedidoTrix = @{
            Uri = "https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/$($contaTrix):generateIdToken"
            Method = "Post"
            Headers = @{ Authorization = "Bearer $acessoTrix" }
            ContentType = "application/json"
            Body = (@{ audience = $origemTrix; includeEmail = $true } | ConvertTo-Json -Compress)
            MaximumRedirection = 0
            TimeoutSec = 30
        }
        for ($tentativaTrix = 1; $tentativaTrix -le 19; $tentativaTrix++) {
            try {
                $respostaTrix = Invoke-RestMethod @pedidoTrix
                break
            } catch {
                $httpTrix = 0
                if ($_.Exception.Response) {
                    $httpTrix = [int]$_.Exception.Response.StatusCode
                }
                $motivosTrix = @()
                $mensagemTrix = $null
                try {
                    $textoErroTrix = $_.ErrorDetails.Message
                    if (-not $textoErroTrix -and $_.Exception.Response) {
                        $leitorTrix = New-Object IO.StreamReader($_.Exception.Response.GetResponseStream())
                        try { $textoErroTrix = $leitorTrix.ReadToEnd() } finally { $leitorTrix.Dispose() }
                    }
                    $erroGoogleTrix = $textoErroTrix | ConvertFrom-Json
                    $mensagemTrix = [string]$erroGoogleTrix.error.message
                    $motivosTrix = @($erroGoogleTrix.error.details | Where-Object { $_.reason } | ForEach-Object { [string]$_.reason })
                } catch {}
                if ($tentativaTrix -eq 1 -or $tentativaTrix -eq 19) {
                    Write-Host "HTTP DA EMISSAO: $httpTrix"
                    foreach ($motivoTrix in $motivosTrix) {
                        if ($motivoTrix -match '^[A-Z0-9_]+
            }
        }
        $tokenTrix = $respostaTrix.token
        if ($tokenTrix -notmatch '^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$') {
            throw "Resposta de token invalida."
        }
        $etapaTrix = "CONFERENCIA_DA_IDENTIDADE"
        $parteTrix = $tokenTrix.Split(".")[1].Replace("-", "+").Replace("_", "/")
        $parteTrix += "=" * ((4 - $parteTrix.Length % 4) % 4)
        $claimsTrix = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($parteTrix)) | ConvertFrom-Json
        if ($claimsTrix.email -ne $contaTrix -or $claimsTrix.aud -ne $origemTrix) {
            throw "Identidade ou destino divergente."
        }
        $expiraTrix = [DateTimeOffset]::FromUnixTimeSeconds([long]$claimsTrix.exp)
        if ($expiraTrix -le [DateTimeOffset]::UtcNow.AddMinutes(5)) {
            throw "Validade insuficiente."
        }
        $etapaTrix = "TESTE_LOCAL_DO_TOKEN"
        foreach ($rotaTrix in @("/health", "/ready")) {
            $consultaTrix = @{
                Uri = $origemTrix + $rotaTrix
                Method = "Get"
                Headers = @{
                    "X-Serverless-Authorization" = "Bearer $tokenTrix"
                    "Cache-Control" = "no-store"
                }
                UseBasicParsing = $true
                MaximumRedirection = 0
                TimeoutSec = 60
            }
            $httpRespostaTrix = Invoke-WebRequest @consultaTrix
            if ([int]$httpRespostaTrix.StatusCode -ne 200) {
                throw "Consulta autenticada nao confirmada."
            }
            Write-Host "TESTE LOCAL $rotaTrix : HTTP 200"
        }
        $etapaTrix = "AREA_DE_TRANSFERENCIA"
        Set-Clipboard -Value $tokenTrix
        $concluidoTrix = $true
    } catch {
        Write-Host "RESULTADO: BLOQUEADO"
        Write-Host "ETAPA: $etapaTrix"
        Write-Host "TIPO: $($_.Exception.GetType().Name)"
    } finally {
        if ($concedidoTrix) {
            $removerTrix = @(
                "iam", "service-accounts", "remove-iam-policy-binding", $contaTrix,
                "--project=$projetoTrix", "--member=$membroTrix",
                "--role=$papelTrix", "--condition=$condicaoTrix", "--quiet"
            )
            & $gcloudTrix @removerTrix
            $limpezaTrix = ($LASTEXITCODE -eq 0)
        }
        $acessoTrix = $tokenTrix = $respostaTrix = $pedidoTrix = $consultaTrix = $httpRespostaTrix = $null
    }
    if (-not $limpezaTrix) {
        Write-Host "REMOCAO DA PERMISSAO: NAO CONFIRMADA"
        Write-Host "LIMITE AUTOMATICO UTC: $limiteTrix"
        throw "Envie o resultado para conferir a limpeza."
    }
    if (-not $concluidoTrix) {
        throw "Token nao preparado. Envie apenas o resultado acima."
    }
    Write-Host "PERMISSAO TEMPORARIA DE EMISSAO: REMOVIDA"
    Write-Host "TOKEN: COPIADO PARA A AREA DE TRANSFERENCIA"
    Write-Host "VALIDADE ATE UTC: $($expiraTrix.UtcDateTime.ToString('yyyy-MM-dd HH:mm:ss'))"
    Write-Host "CHAVES PERMANENTES CRIADAS: 0"
    Write-Host "Cole o token somente no VALOR do segredo Wix."
    Write-Host "=== FIM ==="
}
) { Write-Host "MOTIVO GOOGLE: $motivoTrix" }
                    }
                    if ($mensagemTrix) {
                        $mensagemTrix = $mensagemTrix -replace '(?i)Bearer\s+\S+', '[CREDENCIAL OMITIDA]'
                        $mensagemTrix = $mensagemTrix -replace '[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}', '[TOKEN OMITIDO]'
                        Write-Host "MENSAGEM GOOGLE: $mensagemTrix"
                    }
                }
                $outrosMotivosTrix = @($motivosTrix | Where-Object { $_ -ne "IAM_PERMISSION_DENIED" })
                if ($httpTrix -ne 403 -or $tentativaTrix -eq 19 -or $outrosMotivosTrix.Count -gt 0) {
                    throw "Emissao nao concluida."
                }
                Write-Host "Aguardando propagacao da permissao ($tentativaTrix/19)..."
                Start-Sleep -Seconds 10
            }
        }
        $tokenTrix = $respostaTrix.token
        if ($tokenTrix -notmatch '^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$') {
            throw "Resposta de token invalida."
        }
        $etapaTrix = "CONFERENCIA_DA_IDENTIDADE"
        $parteTrix = $tokenTrix.Split(".")[1].Replace("-", "+").Replace("_", "/")
        $parteTrix += "=" * ((4 - $parteTrix.Length % 4) % 4)
        $claimsTrix = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($parteTrix)) | ConvertFrom-Json
        if ($claimsTrix.email -ne $contaTrix -or $claimsTrix.aud -ne $origemTrix) {
            throw "Identidade ou destino divergente."
        }
        $expiraTrix = [DateTimeOffset]::FromUnixTimeSeconds([long]$claimsTrix.exp)
        if ($expiraTrix -le [DateTimeOffset]::UtcNow.AddMinutes(5)) {
            throw "Validade insuficiente."
        }
        $etapaTrix = "TESTE_LOCAL_DO_TOKEN"
        foreach ($rotaTrix in @("/health", "/ready")) {
            $consultaTrix = @{
                Uri = $origemTrix + $rotaTrix
                Method = "Get"
                Headers = @{
                    "X-Serverless-Authorization" = "Bearer $tokenTrix"
                    "Cache-Control" = "no-store"
                }
                UseBasicParsing = $true
                MaximumRedirection = 0
                TimeoutSec = 60
            }
            $httpRespostaTrix = Invoke-WebRequest @consultaTrix
            if ([int]$httpRespostaTrix.StatusCode -ne 200) {
                throw "Consulta autenticada nao confirmada."
            }
            Write-Host "TESTE LOCAL $rotaTrix : HTTP 200"
        }
        $etapaTrix = "AREA_DE_TRANSFERENCIA"
        Set-Clipboard -Value $tokenTrix
        $concluidoTrix = $true
    } catch {
        Write-Host "RESULTADO: BLOQUEADO"
        Write-Host "ETAPA: $etapaTrix"
        Write-Host "TIPO: $($_.Exception.GetType().Name)"
    } finally {
        if ($concedidoTrix) {
            $removerTrix = @(
                "iam", "service-accounts", "remove-iam-policy-binding", $contaTrix,
                "--project=$projetoTrix", "--member=$membroTrix",
                "--role=$papelTrix", "--condition=$condicaoTrix", "--quiet"
            )
            & $gcloudTrix @removerTrix
            $limpezaTrix = ($LASTEXITCODE -eq 0)
        }
        $acessoTrix = $tokenTrix = $respostaTrix = $pedidoTrix = $consultaTrix = $httpRespostaTrix = $null
    }
    if (-not $limpezaTrix) {
        Write-Host "REMOCAO DA PERMISSAO: NAO CONFIRMADA"
        Write-Host "LIMITE AUTOMATICO UTC: $limiteTrix"
        throw "Envie o resultado para conferir a limpeza."
    }
    if (-not $concluidoTrix) {
        throw "Token nao preparado. Envie apenas o resultado acima."
    }
    Write-Host "PERMISSAO TEMPORARIA DE EMISSAO: REMOVIDA"
    Write-Host "TOKEN: COPIADO PARA A AREA DE TRANSFERENCIA"
    Write-Host "VALIDADE ATE UTC: $($expiraTrix.UtcDateTime.ToString('yyyy-MM-dd HH:mm:ss'))"
    Write-Host "CHAVES PERMANENTES CRIADAS: 0"
    Write-Host "Cole o token somente no VALOR do segredo Wix."
    Write-Host "=== FIM ==="
}
