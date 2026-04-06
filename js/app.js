class AppController {
    constructor() {
        this.storage = new StorageManager();
        this.ui = new UIManager(this.storage);
        this.pendingDelete = null; // { type: 'project'|'task', id: number }
        this.currentEvidenceFile = null;
        this.currentProjectId = null;
        
        // Expose immediately for UI events
        window.app = this;
        window.ui = this.ui;
        
        this.init();
    }

    async init() {
        await this.ui.init();
        
        // Check Identity
        const currentUser = sessionStorage.getItem('control_ati_user');
        if (!currentUser) {
            this.ui.openLoginModal();
        } else {
            this.ui.renderUserProfile();
        }

        this.setupEventListeners();
        this.setupEvidenceModal();
        
        // Initial load of users for selects
        const users = await this.storage.getUsers();
        this.ui.updateUserSelects(users);
    }

    setupEventListeners() {
        // Theme
        document.getElementById('themeToggle').addEventListener('click', () => {
            this.ui.toggleTheme();
        });

        // Navigation Views
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', (e) => {
                const view = e.currentTarget.dataset.view;
                if (!view) return; // Allow normal link behavior if no data-view
                
                e.preventDefault();
                document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
                e.currentTarget.classList.add('active');
                
                this.switchView(view);
            });
        });

        // Project Filters
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
                e.currentTarget.classList.add('active');
                this.ui.currentFilter = e.currentTarget.dataset.filter;
                this.ui.renderProjects();
            });
        });

        // Sidebar Toggle for Mobile
        const sidebarToggle = document.getElementById('sidebarToggle');
        const sidebar = document.querySelector('.sidebar');
        if (sidebarToggle && sidebar) {
            sidebarToggle.addEventListener('click', () => {
                sidebar.classList.toggle('open');
            });

            // Close sidebar when clicking a nav item on mobile
            document.querySelectorAll('.nav-item').forEach(item => {
                item.addEventListener('click', () => {
                    if (window.innerWidth <= 900) {
                        sidebar.classList.remove('open');
                    }
                });
            });
        }

        // Modals - Close buttons
        document.querySelectorAll('.close-modal, .close-modal-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const modal = e.target.closest('.modal-overlay');
                if (modal) modal.classList.remove('active');
            });
        });

        // Close modal on click outside (except for loginModal)
        document.querySelectorAll('.modal-overlay:not(#loginModal)').forEach(overlay => {
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) {
                    overlay.classList.remove('active');
                }
            });
        });

        // Project Modal
        document.getElementById('btnNewProject').addEventListener('click', () => {
            this.openProjectModal();
        });

        document.getElementById('projectForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveProject();
        });

        document.getElementById('taskForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveTask();
        });

        const rejForm = document.getElementById('rejectionForm');
        if (rejForm) {
            rejForm.addEventListener('submit', (e) => this.submitRejection(e));
        }

        // Confirm Delete Modal
        document.getElementById('btnCancelConfirm').addEventListener('click', () => {
            this.ui.closeModal('confirmModal');
            this.pendingDelete = null;
        });

        document.getElementById('btnConfirmAction').addEventListener('click', () => {
            this.executeDelete();
        });

        // Export/Import
        document.getElementById('btnExport').addEventListener('click', () => this.exportData());
        
        const btnGlobalPrint = document.getElementById('btnGlobalPrint');
        if (btnGlobalPrint) {
            btnGlobalPrint.addEventListener('click', () => {
                if (this.currentProjectId) {
                    this.generateReport(this.currentProjectId);
                } else {
                    console.error("Nenhum projeto selecionado para impressão.");
                }
            });
        }
        
        const fileInput = document.getElementById('importFile');
        document.getElementById('btnImport').addEventListener('click', () => fileInput.click());
        fileInput.addEventListener('change', (e) => this.importData(e));

        // Login Form
        const loginForm = document.getElementById('loginForm');
        if (loginForm) {
            loginForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const nicknameInput = document.getElementById('loginName').value.trim();
                if (nicknameInput) {
                    const user = await this.storage.validateUser(nicknameInput);
                    if (user) {
                        sessionStorage.setItem('control_ati_user', user.nickname);
                        sessionStorage.setItem('control_ati_role', user.role || 'colaborador');
                        sessionStorage.setItem('control_ati_fullname', user.fullName || user.nickname);
                        this.ui.closeLoginModal();
                        window.location.reload();
                    } else {
                        alert('Usuário não encontrado. Se for o primeiro acesso, utilize "Admin".');
                    }
                }
            });
        }

        // Users Management Listeners
        // Users Management
        const btnNewUser = document.getElementById('btnNewUser');
        if (btnNewUser) {
            btnNewUser.addEventListener('click', () => this.openUserModal());
        }

        const userForm = document.getElementById('userForm');
        if (userForm) {
            userForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.saveUser();
            });
        }

        // Users Management Delegated Clicks
        const usersList = document.getElementById('usersList');
        if (usersList) {
            usersList.addEventListener('click', (e) => {
                const tr = e.target.closest('tr[data-user-id]');
                if (!tr) return;
                
                const id = tr.getAttribute('data-user-id');
                
                if (e.target.closest('.action-edit-user')) {
                    this.editUser(id);
                } else if (e.target.closest('.action-delete-user')) {
                    this.deleteUserConfirm(id);
                }
            });
        }
    }

    switchView(view, projectId = null) {
        this.currentProjectId = projectId;
        document.querySelectorAll('.view-section').forEach(sec => sec.classList.add('d-none'));
        const targetView = document.getElementById(view + 'View');
        if (targetView) targetView.classList.remove('d-none');
        
        // Body state class
        document.body.classList.toggle('dashboard-active', view === 'dashboard');

        // Header Actions Visibility
        const btnPrint = document.getElementById('btnGlobalPrint');
        
        // Hide sidebar on presentation mode if desired, or keep it. 
        const sidebar = document.querySelector('.sidebar');
        if (view === 'singleProject') {
            if (sidebar) sidebar.classList.add('d-none');
            document.querySelector('.main-content').style.marginLeft = '0';
            if (btnPrint) btnPrint.classList.remove('d-none');
        } else {
            if (sidebar) sidebar.classList.remove('d-none');
            document.querySelector('.main-content').style.marginLeft = '';
            if (btnPrint) btnPrint.classList.add('d-none');
        }

        // Export/Import ONLY on dashboard
        const btnExport = document.getElementById('btnExport');
        const btnImport = document.getElementById('btnImport');
        if (view === 'dashboard') {
            if (btnExport) btnExport.classList.remove('d-none');
            if (btnImport) btnImport.classList.remove('d-none');
        } else {
            if (btnExport) btnExport.classList.add('d-none');
            if (btnImport) btnImport.classList.add('d-none');
        }

        if (view === 'dashboard') {
            document.getElementById('pageTitle').textContent = 'Visão Geral';
            document.getElementById('pageSubtitle').textContent = 'Acompanhe as métricas e carga de trabalho de sua equipe.';
            this.ui.renderDashboardAnalytics();
        } else if (view === 'projects') {
            document.getElementById('pageTitle').textContent = 'Meus Projetos';
            document.getElementById('pageSubtitle').textContent = 'Gerencie todos os seus cadernos e grupos de atividades.';
            this.ui.renderProjects();
        } else if (view === 'users') {
            document.getElementById('pageTitle').textContent = 'Gestão de Usuários';
            document.getElementById('pageSubtitle').textContent = 'Cadastre e gerencie as permissões da sua equipe.';
            this.loadUsers();
        } else if (view === 'singleProject' && projectId) {
            document.getElementById('pageTitle').textContent = 'Modo Apresentação';
            document.getElementById('pageSubtitle').textContent = 'Detalhamento exclusivo para análise e reporte ao cliente.';
            this.ui.renderSingleProject(projectId);
        }
    }

    // --- Projects Logic ---
    openProjectModal(projectId = null) {
        const form = document.getElementById('projectForm');
        form.reset();
        
        if (projectId) {
            this.storage.getProject(projectId).then(project => {
                if (project) {
                    document.getElementById('projectModalTitle').textContent = 'Editar Projeto';
                    document.getElementById('projectId').value = project.id;
                    document.getElementById('projectName').value = project.name;
                    document.getElementById('projectDesc').value = project.desc || '';
                    document.getElementById('projectOwner').value = project.owner || '';
                    document.getElementById('projectDeadline').value = project.deadline || '';
                    document.getElementById('projectStatus').value = project.status;
                }
            });
        } else {
            document.getElementById('projectModalTitle').textContent = 'Novo Projeto';
            document.getElementById('projectId').value = '';
            document.getElementById('projectOwner').value = '';
            document.getElementById('projectStatus').value = 'nao-iniciado';
        }
        
        this.ui.openModal('projectModal');
    }

    editProject(id) {
        this.openProjectModal(id);
    }

    async saveProject() {
        const id = document.getElementById('projectId').value;
        const name = document.getElementById('projectName').value.trim();
        const desc = document.getElementById('projectDesc').value.trim();
        const owner = document.getElementById('projectOwner').value.trim();
        const deadline = document.getElementById('projectDeadline').value;
        const status = document.getElementById('projectStatus').value;

        if (!name) {
            this.ui.showToast('O nome do projeto é obrigatório.', 'error');
            return;
        }

        const project = {
            name,
            desc,
            owner,
            deadline,
            status
        };

        if (id) project.id = id;

        try {
            const oldProject = id ? await this.storage.getProject(id) : null;
            const oldStatus = oldProject ? oldProject.status : null;
            
            const savedProject = await this.storage.saveProject(project);
            
            let autoCompleted = false;
            let autoReverted = false;
            if (savedProject.id) {
                const tasks = await this.storage.getTasksByProject(savedProject.id);
                if (status === 'concluido') {
                    for (let task of tasks) {
                        if (task.status !== 'concluido') {
                            await this.storage.updateTaskStatus(task.id, 'concluido');
                            autoCompleted = true;
                        }
                    }
                } else if (status === 'nao-iniciado') {
                    // RESET GERAL: Se mover projeto para Não Iniciado, as tarefas resetam para Pendente
                    for (let task of tasks) {
                        if (task.status !== 'pendente') {
                            await this.storage.updateTaskStatus(task.id, 'pendente');
                            autoReverted = true;
                        }
                    }
                }
            }
            
            this.ui.closeModal('projectModal');
            await this.ui.renderAll();
            
            if (autoCompleted) {
                this.ui.showToast('Projeto e todas as suas atividades finalizadas!');
            } else if (autoReverted) {
                this.ui.showToast('Projeto reativado. Atividades pendentes para revisão.');
            } else {
                this.ui.showToast(id ? 'Projeto atualizado com sucesso!' : 'Projeto criado com sucesso!');
            }
        } catch (e) {
            this.ui.showToast(e.message, 'error');
        }
    }

    // --- Tasks Logic ---
    openTaskModal(projectId, taskId = null) {
        const form = document.getElementById('taskForm');
        form.reset();
        document.getElementById('taskProjectId').value = projectId;

        if (taskId) {
            this.storage.getTask(taskId).then(task => {
                if (task) {
                    document.getElementById('taskModalTitle').textContent = 'Editar Atividade';
                    document.getElementById('taskId').value = task.id;
                    document.getElementById('taskName').value = task.name;
                    document.getElementById('taskDesc').value = task.desc || '';
                    document.getElementById('taskOwner').value = task.owner || '';
                    document.getElementById('taskDeadline').value = task.deadline || '';
                    document.getElementById('taskPriority').value = task.priority;
                    document.getElementById('taskStatusForm').value = task.status;
                }
            });
        } else {
            document.getElementById('taskModalTitle').textContent = 'Nova Atividade';
            document.getElementById('taskId').value = '';
            document.getElementById('taskOwner').value = '';
            document.getElementById('taskDeadline').value = '';
            document.getElementById('taskPriority').value = 'media';
            document.getElementById('taskStatusForm').value = 'pendente';
        }

        this.ui.openModal('taskModal');
    }

    async editTask(id) {
        const task = await this.storage.getTask(id);
        if (task) {
            this.openTaskModal(task.projectId, id);
        }
    }

    async saveTask() {
        const projectId = document.getElementById('taskProjectId').value;
        const id = document.getElementById('taskId').value;
        const name = document.getElementById('taskName').value.trim();
        const desc = document.getElementById('taskDesc').value.trim();
        const owner = document.getElementById('taskOwner').value.trim();
        const deadline = document.getElementById('taskDeadline').value;
        const priority = document.getElementById('taskPriority').value;
        const status = document.getElementById('taskStatusForm').value;

        if (!name) {
            this.ui.showToast('O nome da atividade é obrigatório.', 'error');
            return;
        }

        const task = {
            projectId: projectId,
            name,
            desc,
            owner,
            deadline,
            priority,
            status
        };

        if (id) task.id = id;

        try {
            await this.storage.saveTask(task);
            await this._syncProjectStatus(projectId);
            this.ui.closeModal('taskModal');
            await this.ui.renderAll();
            this.ui.showToast(id ? 'Atividade atualizada com sucesso!' : 'Atividade adicionada!');
        } catch (e) {
            this.ui.showToast(e.message, 'error');
        }
    }

    // Intercepts status change — opens evidence modal for non-admins completing a task
    async handleTaskStatusChange(id, newStatus, selectEl) {
        const { role } = this.storage.getCurrentUser();
        
        // Admin can complete directly; others must submit evidence
        if (newStatus === 'concluido' && role !== 'admin') {
            // Revert select visually (will be updated after submit or cancel)
            if (selectEl) selectEl.value = selectEl.dataset.prev || 'em-progresso';
            this.openEvidenceModal(id);
            return;
        }
        
        // Track previous value on the select element
        if (selectEl) selectEl.dataset.prev = newStatus;
        await this.changeTaskStatus(id, newStatus);
    }

    async changeTaskStatus(id, newStatus) {
        try {
            const task = await this.storage.getTask(id);
            const finalStatus = await this.storage.updateTaskStatus(id, newStatus);
            if (task && task.projectId) {
                await this._syncProjectStatus(task.projectId);
            }
            await this.ui.renderAll();
            let toastMsg = 'Status da atividade atualizado.';
            if (finalStatus === 'revisao') toastMsg = 'Atividade enviada para revisão do Administrador.';
            this.ui.showToast(toastMsg);
        } catch (e) {
            this.ui.showToast(e.message || 'Erro ao atualizar status.', 'error');
        }
    }

    openEvidenceModal(taskId) {
        const form = document.getElementById('evidenceForm');
        if (!form) return;
        form.reset();
        this.currentEvidenceFile = null;
        document.getElementById('evidenceTaskId').value = taskId;
        document.getElementById('fileSelected').style.display = 'none';
        document.getElementById('fileUploadArea').style.display = 'flex';
        this.ui.openModal('evidenceModal');
    }

    setupEvidenceModal() {
        const fileInput = document.getElementById('evidenceFile');
        const fileUploadArea = document.getElementById('fileUploadArea');
        const fileSelected = document.getElementById('fileSelected');
        const fileSelectedName = document.getElementById('fileSelectedName');
        const btnRemove = document.getElementById('btnRemoveFile');
        const evidenceForm = document.getElementById('evidenceForm');
        
        if (!fileInput) return;

        // Click on upload area triggers file input
        fileUploadArea.addEventListener('click', () => fileInput.click());

        // Drag and drop
        fileUploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            fileUploadArea.style.borderColor = 'var(--primary)';
            fileUploadArea.style.background = 'rgba(99,102,241,0.05)';
        });
        fileUploadArea.addEventListener('dragleave', () => {
            fileUploadArea.style.borderColor = '';
            fileUploadArea.style.background = '';
        });
        fileUploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            fileUploadArea.style.borderColor = '';
            fileUploadArea.style.background = '';
            if (e.dataTransfer.files[0]) {
                this.currentEvidenceFile = e.dataTransfer.files[0];
                this.handleFileSelected(this.currentEvidenceFile);
            }
        });

        // Show selected file name
        fileInput.addEventListener('change', () => {
            if (fileInput.files[0]) {
                this.currentEvidenceFile = fileInput.files[0];
                this.handleFileSelected(this.currentEvidenceFile);
            }
        });

        // Remove selected file
        btnRemove.addEventListener('click', () => {
            this.currentEvidenceFile = null;
            fileInput.value = '';
            fileSelected.style.display = 'none';
            fileUploadArea.style.display = 'flex';
        });

        // Form submit
        evidenceForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.submitEvidence();
        });
    }

    handleFileSelected(file) {
        const fileSelected = document.getElementById('fileSelected');
        const fileUploadArea = document.getElementById('fileUploadArea');
        const fileSelectedName = document.getElementById('fileSelectedName');

        if (file.size > 700 * 1024) {
            this.ui.showToast(`Arquivo muito grande (${(file.size/1024).toFixed(0)}KB). Máximo permitido: 700KB.`, 'error');
            this.currentEvidenceFile = null;
            return;
        }

        console.log('[handleFileSelected] Arquivo selecionado:', file.name);
        fileSelectedName.textContent = file.name;
        fileSelected.style.display = 'flex';
        fileUploadArea.style.display = 'none';
    }

    async submitEvidence() {
        const taskId = document.getElementById('evidenceTaskId').value;
        const comment = document.getElementById('evidenceComment').value.trim();
        const fileInput = document.getElementById('evidenceFile');
        const btn = document.getElementById('btnSubmitEvidence');

        if (!comment) {
            this.ui.showToast('Escreva uma mensagem descrevendo o que foi feito.', 'error');
            return;
        }

        const originalHtml = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Enviando...';
        btn.disabled = true;

        try {
            let fileUrl = null;
            let fileName = null;

            // Upload file if selected
            if (this.currentEvidenceFile) {
                console.log('[submitEvidence] Enviando arquivo:', this.currentEvidenceFile.name);
                btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Enviando arquivo...';
                const result = await this.storage.uploadEvidence(taskId, this.currentEvidenceFile);
                fileUrl = result.url;
                fileName = result.name;
                console.log('[submitEvidence] Upload concluído:', fileName);
            } else {
                console.log('[submitEvidence] Sem arquivo anexo.');
            }

            await this.storage.submitTaskForReview(taskId, comment, fileUrl, fileName);
            const task = await this.storage.getTask(taskId);
            if (task) await this._syncProjectStatus(task.projectId);
            
            this.ui.closeModal('evidenceModal');
            await this.ui.renderAll();
            this.ui.showToast('Atividade enviada para revisão do Administrador!');
        } catch (e) {
            console.error('[submitEvidence]', e);
            this.ui.showToast(e.message || 'Erro ao enviar evidência.', 'error');
        } finally {
            btn.innerHTML = originalHtml;
            btn.disabled = false;
        }
    }

    async downloadEvidence(taskId) {
        try {
            const task = await this.storage.getTask(taskId);
            if (!task || !task.evidence || !task.evidence.fileUrl) {
                this.ui.showToast('Arquivo não encontrado.', 'error');
                return;
            }

            const { fileUrl, fileName } = task.evidence;

            // Create a temporary link and trigger download
            const a = document.createElement('a');
            a.href = fileUrl;
            a.download = fileName || 'arquivo_evidencia';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        } catch (e) {
            this.ui.showToast('Erro ao baixar o arquivo.', 'error');
        }
    }

    async approveTask(id) {
        try {
            this.ui.closeReportModal(); // Fecha o painel lateral ao aprovar
            await this.storage.approveTask(id);
            const task = await this.storage.getTask(id);
            if (task) await this._syncProjectStatus(task.projectId);
            await this.ui.renderAll();
            this.ui.showToast('Atividade aprovada e concluída!');
        } catch (e) {
            this.ui.showToast('Erro ao aprovar.', 'error');
        }
    }

    rejectTask(id) {
        this.ui.closeReportModal(); // Fecha o painel lateral para mostrar o modal de feedback
        document.getElementById('rejectionTaskId').value = id;
        document.getElementById('rejectionFeedback').value = '';
        this.ui.openModal('rejectionModal');
    }

    async submitRejection(e) {
        e.preventDefault();
        const taskId = document.getElementById('rejectionTaskId').value;
        const feedback = document.getElementById('rejectionFeedback').value.trim();
        const btn = document.getElementById('btnSubmitRejection');

        console.log('[submitRejection] Enviando Feedback:', { taskId, feedback });

        if (!feedback) {
            alert('Você deve escrever um motivo para a recusa.');
            return;
        }

        const originalHtml = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Enviando...';
        btn.disabled = true;

        try {
            await this.storage.rejectTask(taskId, feedback);
            const task = await this.storage.getTask(taskId);
            if (task) await this._syncProjectStatus(task.projectId);

            this.ui.closeModal('rejectionModal');
            await this.ui.renderAll();
            this.ui.showToast('Atividade retornada com feedback para o editor.', 'warning');
            
            if (document.getElementById('reportOverlay').classList.contains('active')) {
                this.openReport('pending-approvals');
            }
        } catch (e) {
            console.error('[submitRejection] ERRO:', e);
            this.ui.showToast('Erro ao recusar.', 'error');
        } finally {
            btn.innerHTML = originalHtml;
            btn.disabled = false;
        }
    }

    // Recalculates and sets the project status based on its tasks.
    // Returns the new status string.
    async _syncProjectStatus(projectId) {
        const project = await this.storage.getProject(projectId);
        if (!project || project.status === 'pausado') return project ? project.status : null;

        const tasks = await this.storage.getTasksByProject(projectId);
        if (tasks.length === 0) return project.status;

        const allDone = tasks.every(t => t.status === 'concluido');
        // Se houver qualquer tarefa em progresso ou revisão, o projeto está em andamento
        const anyActive = tasks.some(t => t.status === 'em-progresso' || t.status === 'revisao');

        let newStatus;
        if (allDone) {
            newStatus = 'concluido';
        } else if (anyActive) {
            newStatus = 'em-andamento';
        } else {
            // Se tudo estiver pendente, o projeto está "Não Iniciado"
            newStatus = 'nao-iniciado';
        }

        if (newStatus !== project.status) {
            await this.storage.updateProjectStatus(projectId, newStatus);
        }
        return newStatus;
    }

    async changeProjectStatus(id, newStatus) {
        try {
            const project = await this.storage.getProject(id);
            const oldStatus = project ? project.status : null;
            
            await this.storage.updateProjectStatus(id, newStatus);
            
            let autoCompleted = false;
            let autoReverted = false;
            
            const tasks = await this.storage.getTasksByProject(id);
            if (newStatus === 'concluido') {
                for (let task of tasks) {
                    if (task.status !== 'concluido') {
                        await this.storage.updateTaskStatus(task.id, 'concluido');
                        autoCompleted = true;
                    }
                }
            } else if (newStatus === 'nao-iniciado') {
                // RESET GERAL: Projeto volta a Não Iniciado, todas as tarefas voltam a Pendente
                for (let task of tasks) {
                    if (task.status !== 'pendente') {
                        await this.storage.updateTaskStatus(task.id, 'pendente');
                        autoReverted = true;
                    }
                }
            }
            
            await this.ui.renderAll();
            
            if (autoCompleted) {
                this.ui.showToast('Projeto e todas as suas atividades finalizadas!');
            } else if (autoReverted) {
                this.ui.showToast('Reset Geral: Projeto e atividades voltaram para Não Iniciado.');
            } else {
                this.ui.showToast('Status do projeto atualizado.');
            }
        } catch (e) {
            this.ui.showToast('Erro ao atualizar status do projeto.', 'error');
        }
    }

    async generateReport(projectId) {
        if (!projectId) return;
        const html = await this.ui.generateProjectStandaloneHTML(projectId);
        const printWindow = window.open('', '_blank');
        if (printWindow) {
            printWindow.document.write(html);
            printWindow.document.close();
        } else {
            alert('Por favor, permita pop-ups para gerar o relatório em uma nova página.');
        }
    }

    // --- Deletion Logic ---
    confirmDelete(type, id) {
        this.pendingDelete = { type, id };
        const msg = type === 'project' 
            ? 'Você está prestes a excluir este projeto e TODAS as suas atividades. Esta ação é irreversível.'
            : 'Você está prestes a excluir esta atividade. Esta ação é irreversível.';
        
        document.getElementById('confirmMessage').textContent = msg;
        this.ui.openModal('confirmModal');
    }

    async executeDelete() {
        if (!this.pendingDelete) return;

        const { type, id } = this.pendingDelete;
        this.pendingDelete = null;
        this.ui.closeModal('confirmModal');

        try {
            if (type === 'project') {
                await this.storage.deleteProject(id);
                this.ui.showToast('Projeto excluído com sucesso.');
            } else if (type === 'task') {
                const task = await this.storage.getTask(id);
                await this.storage.deleteTask(id);
                if (task) await this._syncProjectStatus(task.projectId);
                this.ui.showToast('Atividade excluída com sucesso.');
            } else if (type === 'user') {
                await this.storage.deleteUser(id);
                this.ui.showToast('Usuário removido com sucesso.');
                await this.loadUsers();
            }
            await this.ui.renderAll();
        } catch (e) {
            console.error('[executeDelete] Erro:', e);
            this.ui.showToast(e.message || 'Erro ao excluir item.', 'error');
        }
    }

    // --- Reports ---
    async openReport(type, param = null) {
        const projects = await this.storage.getProjects();
        const tasks    = await this.storage.getTasks();
        const today    = new Date().toISOString().split('T')[0];

        const statusLabel = { 'nao-iniciado': 'Não Iniciado', 'em-andamento': 'Em Andamento', 'pausado': 'Pausado', 'concluido': 'Concluído', 'pendente': 'Pendente', 'em-progresso': 'Em Andamento' };
        const statusClass = { 'nao-iniciado': 'nao-iniciado', 'em-andamento': 'em-andamento', 'pausado': 'pausado', 'concluido': 'concluido', 'pendente': 'pendente', 'em-progresso': 'em-progresso' };

        const fmtDate = (iso) => { if (!iso) return 'S/ Prazo'; const [y,m,d] = iso.split('-'); return `${d}/${m}/${y}`; };
        const diffDays = (iso) => { const ms = new Date(today) - new Date(iso); return Math.floor(ms / 86400000); };

        const projectMap = {};
        projects.forEach(p => projectMap[p.id] = p.name);

        // Weighted progress helper
        const calcProgress = (pTasks) => {
            if (!pTasks.length) return 0;
            const w = { 'pendente': 0, 'em-progresso': 1/3, 'concluido': 1 };
            return Math.round(pTasks.reduce((s,t) => s + (w[t.status] ?? 0), 0) / pTasks.length * 100);
        };

        const emptyHtml = (icon, msg) => `<div class="report-empty"><i class="fas ${icon}"></i><p>${msg}</p></div>`;

        const renderProjectItem = (p) => {
            const pTasks = tasks.filter(t => t.projectId === p.id);
            const prog = calcProgress(pTasks);
            const activitiesList = pTasks.length === 0 
                ? '<div class="report-item-sub" style="padding-top:0.2rem">Sem atividades.</div>'
                : pTasks.map(t => {
                    const isOverdue = t.status !== 'concluido' && t.deadline && t.deadline < today;
                    return `
                        <div class="report-item-sub" style="margin-left: 0.4rem; border-left: 2px solid var(--border); padding-left: 0.5rem; margin-bottom: 0.25rem; display: flex; flex-direction: column; gap: 0.1rem; align-items: flex-start; text-align: left;">
                            <span style="font-weight: 500; font-size: 0.82rem; color: var(--text-main);">${this.ui.escapeHTML(t.name)}</span>
                            <div style="display: flex; gap: 0.4rem; font-size: 0.68rem; align-items: center; flex-wrap: wrap; justify-content: flex-start;">
                                <span class="badge ${statusClass[t.status]}" style="font-size:0.6rem; padding: 0.1rem 0.35rem; line-height: 1;">${statusLabel[t.status] || t.status}</span>
                                ${t.owner ? `<span><i class="fas fa-user" style="font-size:0.6rem"></i> ${this.ui.escapeHTML(t.owner)}</span>` : ''}
                                ${t.deadline ? `<span style="${isOverdue ? 'color:#dc2626; font-weight:600' : ''}"><i class="fas fa-calendar-day" style="font-size:0.6rem"></i> ${fmtDate(t.deadline)}</span>` : ''}
                            </div>
                        </div>
                    `;
                }).join('');

            return `
                <div class="report-item">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                        <div class="report-item-title" style="flex:1;">${this.ui.escapeHTML(p.name)}</div>
                        <span class="badge ${statusClass[p.status]}" style="font-size:0.65rem;">${statusLabel[p.status] || p.status}</span>
                    </div>
                    ${p.desc ? `<div class="report-item-sub" style="font-style: italic; font-size: 0.78rem; border-left: 3px solid var(--primary); padding-left: 0.5rem; margin: 0.35rem 0;">${this.ui.escapeHTML(p.desc)}</div>` : ''}
                    <div class="report-item-meta" style="margin-top:0.4rem;">
                        <span class="report-item-sub"><i class="far fa-calendar-alt"></i> ${fmtDate(p.deadline)}</span>
                        ${p.owner ? `<span class="report-item-sub"><i class="fas fa-user-circle"></i> ${this.ui.escapeHTML(p.owner)}</span>` : ''}
                    </div>
                    <div class="report-progress" style="margin-top:0.6rem;"><div class="report-progress-fill" style="width:${prog}%"></div></div>
                    <div class="report-item-sub" style="justify-content:flex-end; font-size:0.75rem; font-weight:600; margin-bottom: 0.5rem;">${prog}%</div>
                    
                    <div style="margin-top: 0.6rem; border-top: 1px dashed var(--border); padding-top: 0.5rem;">
                        <div style="font-size: 0.7rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase; margin-bottom: 0.4rem; display: flex; align-items:center; gap:0.3rem; justify-content: flex-start;">
                            <i class="fas fa-stream"></i> Atividades (${pTasks.length})
                        </div>
                        ${activitiesList}
                    </div>
                </div>
            `;
        };

        const configs = {
            'total-projects': {
                title: 'Total de Projetos',
                icon: 'fa-layer-group',
                iconBg: 'var(--status-active-bg)',
                iconColor: 'var(--primary)',
                build: () => projects.length ? projects.map(renderProjectItem).join('') : emptyHtml('fa-folder-open', 'Nenhum projeto criado.')
            },
            'active-projects': {
                title: 'Projetos não Iniciados',
                icon: 'fa-box',
                iconBg: 'var(--status-paused-bg)',
                iconColor: 'var(--status-paused-text)',
                build: () => {
                    const filtered = projects.filter(p => p.status === 'nao-iniciado');
                    return filtered.length ? filtered.map(renderProjectItem).join('') : emptyHtml('fa-check-double', 'Não há projetos pendentes de início.');
                }
            },
            'projects-in-progress': {
                title: 'Projetos em Andamento',
                icon: 'fa-spinner',
                iconBg: 'rgba(99,102,241,0.15)',
                iconColor: '#6366f1',
                build: () => {
                    const filtered = projects.filter(p => p.status === 'em-andamento');
                    return filtered.length ? filtered.map(renderProjectItem).join('') : emptyHtml('fa-play', 'Nenhum projeto marcado como em andamento.');
                }
            },
            'completed-projects': {
                title: 'Projetos Concluídos',
                icon: 'fa-check-double',
                iconBg: 'var(--status-done-bg)',
                iconColor: 'var(--status-done-text)',
                build: () => {
                    const filtered = projects.filter(p => p.status === 'concluido');
                    return filtered.length ? filtered.map(renderProjectItem).join('') : emptyHtml('fa-hourglass-start', 'Nenhum projeto concluído ainda.');
                }
            },
            'total-tasks': {
                title: 'Total de Atividades',
                icon: 'fa-tasks',
                iconBg: 'var(--status-pending-bg)',
                iconColor: 'var(--status-pending-text)',
                build: () => {
                    if (!tasks.length) return emptyHtml('fa-clipboard', 'Nenhuma atividade cadastrada.');
                    // Group by project
                    const grouped = {};
                    tasks.forEach(t => {
                        const pid = t.projectId;
                        if (!grouped[pid]) grouped[pid] = [];
                        grouped[pid].push(t);
                    });
                    return Object.entries(grouped).map(([pid, pTasks]) => {
                        const pName = projectMap[pid] || 'Projeto removido';
                        const items = pTasks.map(t => {
                            const isOverdue = t.status !== 'concluido' && t.deadline && t.deadline < today;
                            return `<div class="report-item" style="margin-left:0.5rem;">
                                <div class="report-item-title">${this.ui.escapeHTML(t.name)}</div>
                                <div class="report-item-meta">
                                    <span class="badge ${statusClass[t.status]}">${statusLabel[t.status] || t.status}</span>
                                    ${t.deadline ? `<span class="report-item-sub ${isOverdue ? 'style="color:#dc2626"' : ''}"><i class="fas fa-calendar-day"></i>${fmtDate(t.deadline)}${isOverdue ? ' ⚠' : ''}</span>` : ''}
                                    ${t.owner ? `<span class="report-item-sub"><i class="fas fa-user"></i>${this.ui.escapeHTML(t.owner)}</span>` : ''}
                                </div>
                            </div>`;
                        }).join('');
                        return `<div class="report-section-label"><i class="fas fa-folder"></i> ${this.ui.escapeHTML(pName)}</div>${items}`;
                    }).join('');
                }
            },
            'completed-tasks': {
                title: 'Atividades Concluídas',
                icon: 'fa-check-circle',
                iconBg: 'var(--status-done-bg)',
                iconColor: 'var(--status-done-text)',
                build: () => {
                    const done = tasks.filter(t => t.status === 'concluido');
                    if (!done.length) return emptyHtml('fa-hourglass-start', 'Nenhuma atividade concluída ainda.');
                    return done.map(t => `<div class="report-item">
                        <div class="report-item-title">${this.ui.escapeHTML(t.name)}</div>
                        <div class="report-item-meta">
                            <span class="badge concluido">Concluído</span>
                            <span class="report-item-sub"><i class="fas fa-folder"></i>${this.ui.escapeHTML(projectMap[t.projectId] || '—')}</span>
                            ${t.owner ? `<span class="report-item-sub"><i class="fas fa-user"></i>${this.ui.escapeHTML(t.owner)}</span>` : ''}
                            ${t.deadline ? `<span class="report-item-sub"><i class="fas fa-calendar-day"></i>${fmtDate(t.deadline)}</span>` : ''}
                        </div>
                    </div>`).join('');
                }
            },
            'pending-approvals': {
                title: 'Aprovações Pendentes',
                icon: 'fa-bell',
                iconBg: 'rgba(245, 158, 11, 0.15)',
                iconColor: '#f59e0b',
                build: () => {
                    const pending = tasks.filter(t => t.status === 'revisao');
                    if (!pending.length) return emptyHtml('fa-check-circle', 'Todas as atividades estão em dia!');
                    return pending.map(t => {
                        const evidence = t.evidence || {};
                        return `
                        <div class="report-item" style="border-left: 4px solid #f59e0b;">
                            <div class="report-item-title">${this.ui.escapeHTML(t.name)}</div>
                            <div class="report-item-meta" style="margin-bottom:0.6rem">
                                <span class="badge revisao" style="background:#f59e0b; color:white; font-size:0.65rem;">AGUARDANDO APROVAÇÃO</span>
                                <span class="report-item-sub"><i class="fas fa-folder"></i>${this.ui.escapeHTML(projectMap[t.projectId] || 'Projeto')}</span>
                            </div>

                            <div style="background: var(--bg-secondary); border-radius: 6px; padding: 0.6rem; margin-bottom: 0.8rem; font-size: 0.8rem;">
                                <div style="color:var(--text-muted); margin-bottom:0.1rem;"><i class="fas fa-user"></i> <strong>${this.ui.escapeHTML(evidence.submittedBy || t.owner || 'Editor')}</strong> escreveu:</div>
                                <div style="color:var(--text-main); font-style:italic;">“${this.ui.escapeHTML(evidence.comment || 'Sem comentário.')}”</div>
                                
                                ${evidence.fileUrl ? `
                                <button onclick="app.downloadEvidence('${t.id}')" style="display:inline-flex; align-items:center; gap:0.3rem; margin-top:0.4rem; background:var(--primary); color:white; border:none; border-radius:4px; padding:0.2rem 0.6rem; font-size:0.7rem; cursor:pointer;">
                                    <i class="fas fa-download"></i> Baixar Anexo
                                </button>` : ''}
                            </div>

                            <div style="display:flex; gap:0.5rem; justify-content: flex-end;">
                                <button class="btn btn-primary btn-sm" onclick="app.approveTask('${t.id}')" style="background:#10b981; border-color:#10b981; padding: 0.3rem 0.8rem; font-size: 0.75rem;">Aprovar</button>
                                <button class="btn btn-outline btn-sm" onclick="app.rejectTask('${t.id}')" style="padding: 0.3rem 0.8rem; font-size: 0.75rem;">Recusar</button>
                            </div>
                        </div>`;
                    }).join('');
                }
            },
            'in-progress': {
                title: 'Em Andamento',
                icon: 'fa-spinner',
                iconBg: 'rgba(99,102,241,0.15)',
                iconColor: '#6366f1',
                build: () => {
                    const inProg = tasks.filter(t => t.status === 'em-progresso');
                    if (!inProg.length) return emptyHtml('fa-coffee', 'Nenhuma atividade em andamento.');
                    return inProg.map(t => {
                        const isOverdue = t.deadline && t.deadline < today;
                        return `<div class="report-item">
                            <div class="report-item-title">${this.ui.escapeHTML(t.name)}</div>
                            <div class="report-item-meta">
                                <span class="badge em-progresso">Em Andamento</span>
                                <span class="report-item-sub"><i class="fas fa-folder"></i>${this.ui.escapeHTML(projectMap[t.projectId] || '—')}</span>
                                ${t.owner ? `<span class="report-item-sub"><i class="fas fa-user"></i>${this.ui.escapeHTML(t.owner)}</span>` : ''}
                            </div>
                            ${t.deadline ? `<div class="report-item-sub" style="${isOverdue ? 'color:#dc2626;font-weight:600;' : ''}"><i class="fas fa-calendar-day"></i>${fmtDate(t.deadline)}${isOverdue ? ' — <b>Atrasada!</b>' : ''}</div>` : ''}
                        </div>`;
                    }).join('');
                }
            },
            'overdue': {
                title: 'Atividades Atrasadas',
                icon: 'fa-exclamation-circle',
                iconBg: '#fee2e2',
                iconColor: '#dc2626',
                build: () => {
                    const overdue = tasks.filter(t => t.status !== 'concluido' && t.deadline && t.deadline < today);
                    if (!overdue.length) return emptyHtml('fa-smile-beam', 'Nenhuma atividade atrasada. 🎉');
                    return overdue.map(t => {
                        const days = diffDays(t.deadline);
                        return `<div class="report-item" style="border-color:#fca5a5;">
                            <div class="report-item-title">${this.ui.escapeHTML(t.name)}</div>
                            <div class="report-item-meta">
                                <span class="badge ${statusClass[t.status]}">${statusLabel[t.status] || t.status}</span>
                                <span class="report-overdue-badge"><i class="fas fa-clock"></i> ${days} dia${days !== 1 ? 's' : ''} atrasada</span>
                            </div>
                            <div class="report-item-sub"><i class="fas fa-folder"></i>${this.ui.escapeHTML(projectMap[t.projectId] || '—')}</div>
                            <div class="report-item-sub" style="color:#dc2626;font-weight:500;"><i class="fas fa-calendar-day"></i>Prazo: ${fmtDate(t.deadline)}</div>
                            ${t.owner ? `<div class="report-item-sub"><i class="fas fa-user"></i>${this.ui.escapeHTML(t.owner)}</div>` : ''}
                        </div>`;
                    }).join('');
                }
            },
            'assignee': {
                title: 'Atribuições: ' + (param || 'Equipe'),
                icon: 'fa-user-astronaut',
                iconBg: 'var(--primary)',
                iconColor: '#ffffff',
                build: () => {
                    if (!param) return emptyHtml('fa-ghost', 'Nenhum usuário foi especificado.');
                    const nome = param; 
                    const aTasks = tasks.filter(t => t.owner === nome);
                    
                    if (!aTasks.length) return emptyHtml('fa-check', 'Nenhuma atribuição encontrada para este usuário.');
                    
                    const openT = aTasks.filter(t => t.status !== 'concluido');
                    const doneT = aTasks.filter(t => t.status === 'concluido');

                    openT.sort((a, b) => {
                        if (a.status === 'em-progresso' && b.status !== 'em-progresso') return -1;
                        if (a.status !== 'em-progresso' && b.status === 'em-progresso') return 1;
                        return 0;
                    });
                    
                    const renderItem = (t) => {
                        const isOverdue = t.status !== 'concluido' && t.deadline && t.deadline < today;
                        const daysDiff = isOverdue ? diffDays(t.deadline) : 0;
                        return `<div class="report-item" ${isOverdue ? 'style="border-color:#fca5a5;"' : (t.status === 'concluido' ? 'style="opacity:0.75;"' : '')}>
                            <div class="report-item-title">${this.ui.escapeHTML(t.name)}</div>
                            <div class="report-item-meta">
                                <span class="badge ${statusClass[t.status]}">${statusLabel[t.status] || t.status}</span>
                                ${isOverdue ? `<span class="report-overdue-badge"><i class="fas fa-clock"></i> ${daysDiff} dia${daysDiff !== 1 ? 's' : ''} atraso</span>` : ''}
                            </div>
                            <div class="report-item-sub"><i class="fas fa-folder"></i>${this.ui.escapeHTML(projectMap[t.projectId] || '—')}</div>
                            ${t.deadline ? `<div class="report-item-sub" style="${isOverdue ? 'color:#dc2626;font-weight:500;' : ''}"><i class="fas fa-calendar-day"></i>Prazo: ${fmtDate(t.deadline)}</div>` : ''}
                        </div>`;
                    };

                    let html = '';
                    if (openT.length) {
                        html += `<h4 style="margin: 0.5rem 0; color: var(--text-main); font-size: 0.95rem; display: flex; align-items: center; gap: 0.5rem;"><i class="fas fa-spinner"></i> Em Aberto (${openT.length})</h4>`;
                        html += openT.map(renderItem).join('');
                    }
                    if (doneT.length) {
                        html += `<h4 style="margin: 1.5rem 0 0.5rem 0; color: var(--text-muted); font-size: 0.95rem; display: flex; align-items: center; gap: 0.5rem;"><i class="fas fa-check-double"></i> Concluídas (${doneT.length})</h4>`;
                        html += doneT.map(renderItem).join('');
                    }
                    return html;
                }
            }
        };

        const cfg = configs[type];
        if (!cfg) return;
        this.ui.openReportModal({ ...cfg, body: cfg.build() });
    }

    // --- Export / Import ---
    async exportData() {
        const btn = document.getElementById('btnExport');
        const originalHtml = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
        
        try {
            const dataStr = await this.storage.exportData();
            const blob = new Blob([dataStr], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `promanager_backup_${new Date().toISOString().split('T')[0]}.json`;
            
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            
            this.ui.showToast('Dados exportados com sucesso!');
        } catch (e) {
            this.ui.showToast('Erro ao exportar dados.', 'error');
        } finally {
            setTimeout(() => btn.innerHTML = originalHtml, 500);
        }
    }

    async importData(e) {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                const success = await this.storage.importData(event.target.result);
                if (success) {
                    await this.ui.renderAll();
                    this.ui.showToast('Dados importados com sucesso!');
                } else {
                    this.ui.showToast('Arquivo de backup inválido.', 'error');
                }
            } catch (err) {
                this.ui.showToast('Erro ao ler arquivo.', 'error');
            }
        };
        reader.readAsText(file);
        
        // Reset file input
        e.target.value = '';
    }

    // --- Users Logic ---
    async loadUsers() {
        const users = await this.storage.getUsers();
        this.ui.renderUsersList(users);
        this.ui.updateUserSelects(users);
    }

    async openUserModal(userId = null) {
        const form = document.getElementById('userForm');
        if (!form) return;
        
        form.reset();
        document.getElementById('userId').value = '';
        document.getElementById('userModalTitle').textContent = 'Novo Usuário';

        if (userId) {
            try {
                const users = await this.storage.getUsers();
                // Compare explicitly as strings and trimming to avoid type issues
                const user = users.find(u => String(u.id) === String(userId));
                if (user) {
                    document.getElementById('userModalTitle').textContent = 'Editar Usuário';
                    document.getElementById('userId').value = String(user.id);
                    document.getElementById('userFullName').value = user.fullName;
                    document.getElementById('userNickname').value = user.nickname;
                    document.getElementById('userRole').value = user.role;
                }
            } catch (e) {
                this.ui.showToast('Erro ao carregar dados do usuário.', 'error');
            }
        }
        this.ui.openModal('userModal');
    }

    async saveUser() {
        const user = {
            id: document.getElementById('userId').value,
            fullName: document.getElementById('userFullName').value,
            nickname: document.getElementById('userNickname').value.toLowerCase().replace(/\s/g, ''),
            role: document.getElementById('userRole').value
        };

        try {
            await this.storage.saveUser(user);
            this.ui.closeModal('userModal');
            this.ui.showToast('Usuário salvo com sucesso!');
            this.loadUsers();
        } catch (e) {
            this.ui.showToast(e.message, 'error');
        }
    }

    editUser(id) {
        this.openUserModal(id);
    }

    deleteUserConfirm(id) {
        this.pendingDelete = { type: 'user', id };
        document.getElementById('confirmTitle').textContent = 'Excluir Usuário?';
        document.getElementById('confirmMessage').textContent = 'Isso removerá o acesso do usuário ao sistema.';
        this.ui.openModal('confirmModal');
    }
}

// Instantiate App
document.addEventListener('DOMContentLoaded', async () => {
    const app = new AppController();
    window.app = app;
});
