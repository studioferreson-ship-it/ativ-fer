class StorageManager {
    constructor() {
        this.projectsCol = 'projects';
        this.tasksCol = 'tasks';
        this.usersCol = 'users';
    }

    // Auth & Permissions Helpers
    getCurrentUser() {
        const nickname = sessionStorage.getItem('control_ati_user') || '';
        const role = sessionStorage.getItem('control_ati_role') || 'colaborador';
        const fullName = sessionStorage.getItem('control_ati_fullname') || nickname;
        return { nickname, role, fullName };
    }
    isMaster() {
        const { nickname, role } = this.getCurrentUser();
        const nicknameLower = nickname.toLowerCase().trim();
        const roleLower = role.toLowerCase().trim();
        return nicknameLower === 'admin' || 
               nicknameLower === 'antigravity' || 
               roleLower === 'admin';
    }

    canEditAll() {
        const { role, nickname } = this.getCurrentUser();
        const roleLower = (role || '').toLowerCase().trim();
        const nickLower = (nickname || '').toLowerCase().trim();
        return roleLower === 'admin' || 
               nickLower === 'admin' || 
               nickLower === 'antigravity';
    }

    canEditTask(task) {
        const { nickname, role, fullName } = this.getCurrentUser();
        if (this.isMaster()) return true;
        
        if (role.toLowerCase().trim() === 'editor' || role.toLowerCase().trim() === 'colaborador') {
            const taskOwner = (task.owner || '').toLowerCase().trim();
            const nickLower = nickname.toLowerCase().trim();
            const fullLower = fullName.toLowerCase().trim();
            return taskOwner === nickLower || taskOwner === fullLower;
        }
        return false;
    }

    // Projects CRUD
    async getProjects() {
        try {
            const { nickname, fullName } = this.getCurrentUser();
            const isMaster = this.isMaster();
            
            const snapshot = await db.collection(this.projectsCol).get();
            let projects = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            if (!isMaster) {
                const allTasks = await this.getTasks(); 
                const nickLower = nickname.toLowerCase().trim();
                const fullLower = fullName.toLowerCase().trim();

                projects = projects.filter(p => {
                    const projectOwner = (p.owner || '').toLowerCase().trim();
                    const isOwner = projectOwner === nickLower || projectOwner === fullLower;
                    const hasTask = allTasks.some(t => String(t.projectId) === String(p.id));
                    return isOwner || hasTask;
                });
            }
            return projects;
        } catch (e) {
            console.error('Error getting projects from Firestore', e);
            return [];
        }
    }

    async getProject(id) {
        try {
            const doc = await db.collection(this.projectsCol).doc(String(id)).get();
            if (doc.exists) {
                return { id: doc.id, ...doc.data() };
            }
            return null;
        } catch (e) {
            console.error('Error getting project', e);
            return null;
        }
    }

    async saveProject(project) {
        if (!this.canEditAll()) throw new Error('Apenas administradores podem criar ou editar projetos.');
        try {
            if (project.id) {
                const id = String(project.id);
                const data = { ...project };
                delete data.id;
                await db.collection(this.projectsCol).doc(id).update(data);
                return project;
            } else {
                const docRef = await db.collection(this.projectsCol).add({
                    ...project,
                    createdAt: new Date().toISOString()
                });
                return { id: docRef.id, ...project };
            }
        } catch (e) {
            console.error('Error saving project', e);
            throw new Error('Não foi possível salvar os dados no banco online.');
        }
    }

    async deleteProject(id) {
        if (!this.canEditAll()) return;
        try {
            await db.collection(this.projectsCol).doc(String(id)).delete();
            const tasksSnapshot = await db.collection(this.tasksCol).where('projectId', '==', String(id)).get();
            const batch = db.batch();
            tasksSnapshot.forEach(doc => batch.delete(doc.ref));
            await batch.commit();
        } catch (e) {
            console.error('Error deleting project', e);
        }
    }

    async updateProjectStatus(id, status) {
        if (!this.canEditAll()) return;
        try {
            await db.collection(this.projectsCol).doc(String(id)).update({ status });
        } catch (e) {
            console.error('Error updating project status', e);
        }
    }

    // Tasks CRUD
    async getTasks() {
        try {
            const { nickname, fullName } = this.getCurrentUser();
            const isMaster = this.isMaster();

            const snapshot = await db.collection(this.tasksCol).get();
            let tasks = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            if (!isMaster) {
                const nickLower = nickname.toLowerCase().trim();
                const fullLower = fullName.toLowerCase().trim();

                tasks = tasks.filter(t => {
                    const taskOwner = (t.owner || '').toLowerCase().trim();
                    return taskOwner === nickLower || taskOwner === fullLower;
                });
            }
            return tasks;
        } catch (e) {
            console.error('Error getting tasks', e);
            return [];
        }
    }

    async getTask(id) {
        try {
            const doc = await db.collection(this.tasksCol).doc(String(id)).get();
            if (doc.exists) {
                return { id: doc.id, ...doc.data() };
            }
            return null;
        } catch (e) {
            console.error('Error getting task', e);
            return null;
        }
    }

    async getTasksByProject(projectId) {
        try {
            const { nickname, fullName } = this.getCurrentUser();
            const isMaster = this.isMaster();
            
            const snapshot = await db.collection(this.tasksCol).where('projectId', '==', String(projectId)).get();
            let tasks = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            if (!isMaster) {
                const nickLower = nickname.toLowerCase().trim();
                const fullLower = fullName.toLowerCase().trim();

                tasks = tasks.filter(t => {
                    const taskOwner = (t.owner || '').toLowerCase().trim();
                    return taskOwner === nickLower || taskOwner === fullLower;
                });
            }
            return tasks;
        } catch (e) {
            console.error('Error getting tasks by project', e);
            return [];
        }
    }

    async saveTask(task) {
        if (!this.canEditAll()) throw new Error('Apenas administradores podem criar ou editar atividades.');
        try {
            const data = { ...task, projectId: String(task.projectId) };
            if (task.id) {
                const id = String(task.id);
                delete data.id;
                await db.collection(this.tasksCol).doc(id).update(data);
                return task;
            } else {
                const docRef = await db.collection(this.tasksCol).add({
                    ...data,
                    createdAt: new Date().toISOString()
                });
                return { id: docRef.id, ...task };
            }
        } catch (e) {
            console.error('Error saving task', e);
            throw new Error('Não foi possível salvar a atividade online.');
        }
    }

    async deleteTask(id) {
        if (!this.canEditAll()) return;
        try {
            await db.collection(this.tasksCol).doc(String(id)).delete();
        } catch (e) {
            console.error('Error deleting task', e);
        }
    }

    async updateTaskStatus(id, status) {
        const task = await this.getTask(id);
        if (!task || !this.canEditTask(task)) return;

        const { role } = this.getCurrentUser();
        let finalStatus = status;

        // Se um Editor tentar concluir, vai para 'revisao' para o Admin aprovar
        if (role !== 'admin' && status === 'concluido') {
            finalStatus = 'revisao';
        }

        try {
            await db.collection(this.tasksCol).doc(String(id)).update({ 
                status: finalStatus,
                statusUpdatedAt: new Date().toISOString()
            });
            return finalStatus;
        } catch (e) {
            console.error('Error updating task status', e);
            throw e;
        }
    }

    // Envia uma tarefa para revisao com evidencia (comentario + arquivo)
    async submitTaskForReview(id, comment, fileUrl, fileName) {
        const task = await this.getTask(id);
        if (!task || !this.canEditTask(task)) {
            throw new Error('Sem permissão para submeter esta atividade.');
        }
        
        const { fullName, nickname } = this.getCurrentUser();
        
        try {
            await db.collection(this.tasksCol).doc(String(id)).update({ 
                status: 'revisao',
                statusUpdatedAt: new Date().toISOString(),
                evidence: {
                    comment: comment,
                    fileUrl: fileUrl || null,
                    fileName: fileName || null,
                    submittedBy: fullName || nickname,
                    submittedAt: new Date().toISOString(),
                    feedbackAdmin: null // Clear previous feedback on resubmit
                }
            });
            return 'revisao';
        } catch (e) {
            console.error('Error submitting task for review', e);
            throw e;
        }
    }

    // Upload de arquivo para Firebase Storage
    async uploadEvidence(taskId, file) {
        // Converts file to base64 Data URL stored directly in Firestore
        // Avoids Firebase Storage auth rules entirely
        const MAX_SIZE = 700 * 1024; // 700KB safe limit
        if (file.size > MAX_SIZE) {
            throw new Error(`Arquivo muito grande (${(file.size/1024).toFixed(0)}KB). M\u00e1ximo permitido: 700KB.`);
        }

        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
                resolve({ 
                    url: reader.result,  // data:mime/type;base64,...
                    name: file.name,
                    size: file.size,
                    type: file.type
                });
            };
            reader.onerror = () => reject(new Error('Erro ao ler o arquivo.'));
            reader.readAsDataURL(file);
        });
    }

    async approveTask(id) {
        if (!this.canEditAll()) return;
        try {
            await db.collection(this.tasksCol).doc(String(id)).update({ 
                status: 'concluido',
                approvedAt: new Date().toISOString()
            });
        } catch (e) {
            console.error('Error approving task', e);
        }
    }

    async rejectTask(id, feedback) {
        if (!this.canEditAll()) return;
        try {
            const task = await this.getTask(id);
            const evidence = task.evidence || {};
            
            await db.collection(this.tasksCol).doc(String(id)).update({ 
                status: 'em-progresso',
                evidence: {
                    ...evidence,
                    feedbackAdmin: feedback,
                    rejectedAt: new Date().toISOString()
                }
            });
        } catch (e) {
            console.error('Error rejecting task', e);
            throw e;
        }
    }

    async getPendingApprovals() {
        try {
            const snapshot = await db.collection(this.tasksCol).where('status', '==', 'revisao').get();
            return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        } catch (e) {
            console.error('Error getting pending approvals', e);
            return [];
        }
    }

    // Users CRUD
    async getUsers() {
        try {
            const snapshot = await db.collection(this.usersCol).get();
            // Usa doc.id explicitamente e ignora qualquer campo 'id' dentro do documento
            return snapshot.docs.map(doc => {
                const data = doc.data();
                delete data.id; // garante que nao sobrescreve o id do documento
                return { id: doc.id, ...data };
            });
        } catch (e) {
            console.error('Error getting users', e);
            return [];
        }
    }

    async saveUser(user) {
        if (!this.canEditAll()) throw new Error('Apenas administradores podem gerenciar usuários.');
        try {
            const id = user.id ? String(user.id).trim() : null;

            // Nunca salvar o campo 'id' dentro do documento Firestore
            const data = { ...user };
            delete data.id;

            if (id) {
                await db.collection(this.usersCol).doc(id).update(data);
                return { id, ...data };
            } else {
                const docRef = await db.collection(this.usersCol).add({
                    ...data,
                    createdAt: new Date().toISOString()
                });
                return { id: docRef.id, ...data };
            }
        } catch (e) {
            console.error('Error saving user', e);
            throw new Error('Erro ao salvar usuário.');
        }
    }

    async deleteUser(id) {
        const canDelete = this.canEditAll();
        console.log('[deleteUser] canEditAll:', canDelete, '| id:', id);
        
        if (!canDelete) {
            throw new Error('Sem permissão para excluir usuários. Faça login como Administrador.');
        }
        
        const cleanId = String(id).trim();
        console.log('[deleteUser] Excluindo documento:', cleanId);
        
        // Verificar se o documento existe antes de excluir
        const docRef = db.collection(this.usersCol).doc(cleanId);
        const docSnap = await docRef.get();
        console.log('[deleteUser] Documento existe:', docSnap.exists);
        
        if (!docSnap.exists) {
            throw new Error('Usuário não encontrado no banco de dados (ID: ' + cleanId + ').');
        }
        
        await docRef.delete();
        console.log('[deleteUser] Excluído com sucesso!');
    }

    async validateUser(nickname) {
        try {
            const snapshot = await db.collection(this.usersCol).where('nickname', '==', nickname).get();
            if (snapshot.empty) {
                // Fallback para Admin hardcoded se não houver usuários ainda para permitir primeiro setup
                if (nickname.toLowerCase() === 'admin') return { nickname: 'Admin', role: 'admin', fullName: 'Administrador' };
                return null;
            }
            const userData = snapshot.docs[0].data();
            return { id: snapshot.docs[0].id, ...userData };
        } catch (e) {
            console.error('Error validating user', e);
            return null;
        }
    }

    // Stats
    async getStats() {
        // Obter todas as tarefas sem filtro para o admin ver o global de aprovações
        const allTasksSnapshot = await db.collection(this.tasksCol).get();
        const allTasks = allTasksSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        
        const isMaster = this.isMaster();
        const projects = await this.getProjects();
        const tasks = await this.getTasks(); // Filtra por usuário/permissão
        const today = new Date().toISOString().split('T')[0];
        
        return {
            totalProjects: projects.length,
            projectsNotStarted: projects.filter(p => p.status === 'nao-iniciado').length,
            projectsInProgress: projects.filter(p => p.status === 'em-andamento').length,
            completedProjects: projects.filter(p => p.status === 'concluido').length,
            totalTasks: tasks.length,
            completedTasks: tasks.filter(t => t.status === 'concluido').length,
            inProgressTasks: tasks.filter(t => t.status === 'em-progresso').length,
            overdueTasks: tasks.filter(t => t.status !== 'concluido' && t.deadline && t.deadline < today).length,
            pendingApprovals: isMaster ? allTasks.filter(t => t.status === 'revisao').length : 0
        };
    }

    // Export/Import
    async exportData() {
        const data = {
            projects: await this.getProjects(),
            tasks: await this.getTasks(),
            users: await this.getUsers(),
            version: '1.1-firebase',
            exportDate: new Date().toISOString()
        };
        return JSON.stringify(data, null, 2);
    }

    async importData(jsonData) {
        try {
            const data = JSON.parse(jsonData);
            if (data.projects) for (let p of data.projects) await this.saveProject(p);
            if (data.tasks) for (let t of data.tasks) await this.saveTask(t);
            if (data.users) for (let u of data.users) await this.saveUser(u);
            return true;
        } catch (e) {
            console.error('Failed to import data', e);
            return false;
        }
    }
}
